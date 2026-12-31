import type { SupabaseClient } from "@supabase/supabase-js";
import { monedaDeLlegada, validarTransaccion } from "@/lib/validaciones";
import {
  MONEDAS_TARJETA,
  type Categoria,
  type Cuenta,
  type EventoEntrada,
  type Identificador,
  type Moneda,
  type ReglaCategoria,
  type TipoTransaccion,
} from "@/lib/tipos";
import { normalizar, type DatosCorreo, type ReferenciaCuenta } from "./parser";
import { anteriorAlSaldoInicial } from "./saldo-inicial";
import { casaDeCambio } from "./casas-cambio";
import { recibidoSegunBoleta, type DatosBoleta } from "./boleta-cambio";

/**
 * Convierte un evento (correo ya leído) en una transacción.
 * Si falta algo —cuenta sin asociar, categoría sin regla, moneda distinta—
 * el evento queda "pendiente" con el motivo, y nunca se adivina.
 *
 * Funciona con cualquier cliente de Supabase: el admin (endpoint de ingesta)
 * o el del usuario (bandeja "Por revisar").
 */

type Contexto = {
  cuentas: Cuenta[];
  identificadores: Identificador[];
  reglas: ReglaCategoria[];
  categorias: Categoria[];
};

export type Propuesta = {
  tipo: TipoTransaccion;
  cuentaId: number | null;
  destinoId: number | null;
  categoriaId: number | null;
  monto: number;
  /** Moneda del monto (la del correo). */
  moneda: Moneda;
  /** Pago de tarjeta: deuda que se paga (la de la moneda que sale). */
  monedaDestino: Moneda | null;
  fecha: string;
  descripcion: string | null;
  /** Nombre de la casa de cambio si el correo es un cambio de moneda. */
  casaDeCambio: string | null;
  faltantes: string[];
};

export async function cargarContexto(db: SupabaseClient): Promise<Contexto> {
  const [cuentas, identificadores, reglas, categorias] = await Promise.all([
    db.from("cuentas").select("*"),
    db.from("cuenta_identificadores").select("*"),
    db.from("reglas_categoria").select("*"),
    db.from("categorias").select("*"),
  ]);
  for (const r of [cuentas, identificadores, reglas, categorias]) {
    if (r.error) throw new Error(r.error.message);
  }
  return {
    cuentas: (cuentas.data ?? []) as Cuenta[],
    identificadores: (identificadores.data ?? []) as Identificador[],
    reglas: (reglas.data ?? []) as ReglaCategoria[],
    categorias: (categorias.data ?? []) as Categoria[],
  };
}

const ETIQUETA_REF: Record<ReferenciaCuenta["tipo"], string> = {
  cuenta: "La cuenta",
  tarjeta_debito: "La tarjeta de débito",
  tarjeta_credito: "La tarjeta de crédito",
  yape: "Tu Yape (celular",
};

export function describirReferencia(ref: ReferenciaCuenta) {
  if (ref.tipo === "yape") return `${ETIQUETA_REF.yape} ***${ref.digitos})`;
  const nombre = ref.nombre ? ` (${ref.nombre})` : "";
  return `${ETIQUETA_REF[ref.tipo]} ****${ref.digitos}${nombre}`;
}

function buscarCuenta(ref: ReferenciaCuenta, ctx: Contexto): Cuenta | null {
  const coincidencias = ctx.identificadores.filter(
    (i) => i.tipo === ref.tipo && i.ultimos_digitos === ref.digitos,
  );
  // La base impide duplicados; si aun así hubiera más de uno, no se elige.
  if (coincidencias.length !== 1) return null;
  return ctx.cuentas.find((c) => c.id === coincidencias[0].cuenta_id) ?? null;
}

/** La regla con el patrón más largo contenido en el texto gana. */
export function buscarCategoria(
  contraparte: string | null,
  tipo: "ingreso" | "gasto",
  ctx: Contexto,
): number | null {
  if (!contraparte) return null;
  const texto = normalizar(contraparte);
  const candidatas = ctx.reglas
    .filter((r) => texto.includes(normalizar(r.patron)))
    .filter((r) => ctx.categorias.find((c) => c.id === r.categoria_id)?.tipo === tipo)
    .sort((a, b) => b.patron.length - a.patron.length);
  return candidatas[0]?.categoria_id ?? null;
}

export function proponer(datos: DatosCorreo, ctx: Contexto): Propuesta {
  const faltantes: string[] = [];

  const origen = buscarCuenta(datos.origen, ctx);
  if (!origen) {
    faltantes.push(
      datos.origen.tipo === "yape"
        ? `${describirReferencia(datos.origen)} no está asociado a ninguna cuenta: elige la cuenta afiliada a Yape.`
        : `${describirReferencia(datos.origen)} no está asociada a ninguna cuenta.`,
    );
  }

  // Una transferencia "a terceros" hacia una cuenta tuya es, para la app,
  // una transferencia entre tus cuentas.
  let destino = datos.destino ? buscarCuenta(datos.destino, ctx) : null;

  // Envío a una casa de cambio: traspaso hacia tu cuenta en la otra moneda.
  // El correo solo trae el lado que sale; lo que llegó lo confirmas tú.
  const casa =
    datos.formato === "transferencia_terceros" && !destino ? casaDeCambio(datos.contraparte) : null;
  if (casa) {
    const candidatas = ctx.cuentas.filter(
      (c) => c.activa && (c.tipo === "debito" || c.tipo === "ahorro") && c.moneda !== datos.moneda,
    );
    destino = candidatas.length === 1 ? candidatas[0] : null;
    if (!destino) {
      faltantes.push(
        datos.recibido
          ? `Cambio de moneda en ${casa}: elige la cuenta donde recibiste el dinero.`
          : `Cambio de moneda en ${casa}: elige la cuenta donde recibiste el dinero y cuánto llegó.`,
      );
    } else if (!datos.recibido) {
      faltantes.push(`Cambio de moneda en ${casa}: falta cuánto recibiste en ${destino.moneda}.`);
    }
  }

  const tipo: TipoTransaccion =
    casa ||
    datos.formato === "transferencia_propia" ||
    datos.formato === "pago_tarjeta" ||
    (datos.formato === "transferencia_terceros" && destino)
      ? "transferencia"
      : "gasto";

  // En un cambio, el número de destino es la cuenta de la casa de cambio: no se asocia.
  if (tipo === "transferencia" && !destino && datos.destino && !casa) {
    faltantes.push(`${describirReferencia(datos.destino)} no está asociada a ninguna cuenta.`);
  }

  const categoriaId = tipo === "gasto" ? buscarCategoria(datos.contraparte, "gasto", ctx) : null;
  if (tipo === "gasto" && !categoriaId) {
    faltantes.push(
      datos.contraparte
        ? `No hay una regla de categoría para "${datos.contraparte}".`
        : "Falta la categoría.",
    );
  }

  // Una tarjeta de crédito bimoneda acepta consumos en soles y en dólares.
  const bimoneda =
    tipo === "gasto" && origen?.tipo === "tarjeta_credito" && MONEDAS_TARJETA.includes(datos.moneda);
  if (origen && origen.moneda !== datos.moneda && !bimoneda) {
    faltantes.push(
      `El monto viene en ${datos.moneda}, pero ${origen.nombre} es una cuenta en ${origen.moneda}.`,
    );
  }
  // Pagar la tarjeta desde una cuenta en dólares paga la deuda en dólares (y en soles, la de soles).
  const monedaDestino =
    tipo === "transferencia" &&
    destino?.tipo === "tarjeta_credito" &&
    MONEDAS_TARJETA.includes(datos.moneda)
      ? datos.moneda
      : null;
  if (
    !casa &&
    tipo === "transferencia" &&
    origen &&
    destino &&
    origen.moneda !== monedaDeLlegada(destino, monedaDestino)
  ) {
    faltantes.push("La transferencia cruza monedas: falta el tipo de cambio.");
  }
  for (const c of [origen, destino]) {
    if (c && !c.activa) faltantes.push(`La cuenta ${c.nombre} está archivada.`);
  }

  const descripcion =
    datos.formato === "consumo_debito" ||
    datos.formato === "consumo_credito" ||
    datos.formato === "pago_servicio"
      ? datos.contraparte
      : datos.formato === "yapeo"
        ? datos.contraparte
          ? `Yape a ${datos.contraparte}`
          : "Yapeo"
        : datos.formato === "pago_tarjeta"
          ? "Pago de tarjeta"
          : casa
            ? `Cambio de moneda en ${casa}`
            : tipo === "gasto" && datos.contraparte
              ? `Transferencia a ${datos.contraparte}`
              : null;

  return {
    tipo,
    cuentaId: origen?.id ?? null,
    destinoId: tipo === "transferencia" ? (destino?.id ?? null) : null,
    categoriaId,
    monto: datos.monto,
    moneda: datos.moneda,
    monedaDestino,
    fecha: datos.fecha,
    descripcion,
    casaDeCambio: casa,
    faltantes,
  };
}

export type ResultadoProceso = {
  estado: EventoEntrada["estado"];
  motivo: string | null;
  transaccionId?: number;
};

async function actualizarEvento(
  db: SupabaseClient,
  id: number,
  estado: EventoEntrada["estado"],
  motivo: string | null,
) {
  await db
    .from("eventos_entrada")
    .update({ estado, motivo, actualizado_en: new Date().toISOString() })
    .eq("id", id);
}

/** Inserta la transacción ligada al evento. El evento_id es único: no hay dobles. */
export async function registrar(
  db: SupabaseClient,
  evento: Pick<EventoEntrada, "id">,
  p: Omit<Propuesta, "faltantes" | "casaDeCambio">,
  ctx: Pick<Contexto, "cuentas">,
  tipoCambio: number | null = null,
): Promise<ResultadoProceso> {
  const previa = anteriorAlSaldoInicial(p, ctx);
  if (previa) {
    await actualizarEvento(db, evento.id, "descartado", previa);
    return { estado: "descartado", motivo: previa };
  }

  const { errores } = validarTransaccion(
    {
      tipo: p.tipo,
      cuenta_id: p.cuentaId,
      cuenta_destino_id: p.destinoId,
      categoria_id: p.categoriaId,
      monto: p.monto,
      tipo_cambio: tipoCambio,
      fecha: p.fecha,
      moneda: p.moneda,
      moneda_destino: p.monedaDestino,
    },
    ctx.cuentas,
  );
  if (errores.length) {
    const motivo = errores.join(" ");
    await actualizarEvento(db, evento.id, "pendiente", motivo);
    return { estado: "pendiente", motivo };
  }

  const { data, error } = await db
    .from("transacciones")
    .insert({
      tipo: p.tipo,
      cuenta_id: p.cuentaId,
      cuenta_destino_id: p.destinoId,
      categoria_id: p.categoriaId,
      monto: p.monto,
      moneda: p.moneda,
      // Solo se guarda si se paga la deuda en la otra moneda de la tarjeta.
      ...(p.monedaDestino &&
      p.monedaDestino !== ctx.cuentas.find((c) => c.id === p.destinoId)?.moneda
        ? { moneda_destino: p.monedaDestino }
        : {}),
      tipo_cambio: tipoCambio,
      fecha: p.fecha,
      descripcion: p.descripcion,
      origen_registro: "correo",
      evento_id: evento.id,
    })
    .select("id")
    .single();

  if (error) {
    // 23505: ya existe una transacción para este evento (reintento).
    if (error.code === "23505") {
      await actualizarEvento(db, evento.id, "registrado", null);
      return { estado: "registrado", motivo: null };
    }
    const motivo = `No se pudo registrar: ${error.message}`;
    await actualizarEvento(db, evento.id, "pendiente", motivo);
    return { estado: "pendiente", motivo };
  }

  await actualizarEvento(db, evento.id, "registrado", null);
  return { estado: "registrado", motivo: null, transaccionId: data.id };
}

/** Remitentes cuyos correos son movimientos (no boletas que esperan a otro correo). */
export const BANCOS_MOVIMIENTOS = ["BCP", "Yape"];

/** Intenta registrar un evento con lo que la app ya sabe. */
export async function procesarEvento(
  db: SupabaseClient,
  evento: EventoEntrada,
  ctx?: Contexto,
): Promise<ResultadoProceso> {
  if (evento.estado === "registrado" || evento.estado === "descartado") {
    return { estado: evento.estado, motivo: evento.motivo };
  }
  if (!evento.datos) {
    return { estado: evento.estado, motivo: evento.motivo };
  }

  const datos = await completarConBoleta(db, evento);
  const contexto = ctx ?? (await cargarContexto(db));
  const propuesta = proponer(datos, contexto);

  // Aunque falten datos, si la cuenta ya se reconoce y es posterior, no hay nada que revisar.
  const previa = anteriorAlSaldoInicial(propuesta, contexto);
  if (previa) {
    await actualizarEvento(db, evento.id, "descartado", previa);
    return { estado: "descartado", motivo: previa };
  }

  if (propuesta.faltantes.length) {
    const motivo = propuesta.faltantes.join(" ");
    await actualizarEvento(db, evento.id, "pendiente", motivo);
    return { estado: "pendiente", motivo };
  }
  const tipoCambio = propuesta.casaDeCambio && datos.recibido ? datos.recibido / datos.monto : null;
  return registrar(db, evento, propuesta, contexto, tipoCambio);
}

/**
 * Re-intenta todos los pendientes. Se llama después de asociar un número
 * o crear una regla, para que los correos que esperaban eso se registren solos.
 */
export async function procesarPendientes(db: SupabaseClient) {
  const { data } = await db
    .from("eventos_entrada")
    .select("*")
    .eq("estado", "pendiente")
    .in("banco", BANCOS_MOVIMIENTOS)
    .not("datos", "is", null)
    .order("recibido_en");
  const eventos = (data ?? []) as EventoEntrada[];
  if (!eventos.length) return { registrados: 0 };

  const ctx = await cargarContexto(db);
  let registrados = 0;
  for (const e of eventos) {
    const r = await procesarEvento(db, e, ctx);
    if (r.estado === "registrado") registrados++;
  }
  return { registrados };
}

// ---------------------------------------------------------------------------
// Boletas de casas de cambio
// ---------------------------------------------------------------------------

/** Las boletas recibidas esperan, fuera de "Por revisar", al correo del BCP de su cambio. */
export const BANCO_BOLETAS = "Kambista";

function esEnvioAKambista(datos: DatosCorreo) {
  return datos.formato === "transferencia_terceros" && casaDeCambio(datos.contraparte) === BANCO_BOLETAS;
}

async function guardarRecibido(db: SupabaseClient, evento: EventoEntrada, recibido: number) {
  const datos = { ...evento.datos!, recibido };
  await db
    .from("eventos_entrada")
    .update({ datos, actualizado_en: new Date().toISOString() })
    .eq("id", evento.id);
  return datos;
}

/**
 * Correo del BCP de un envío a Kambista: si la boleta llegó antes,
 * toma de ella cuánto llegó y la da por usada.
 */
async function completarConBoleta(db: SupabaseClient, evento: EventoEntrada): Promise<DatosCorreo> {
  const datos = evento.datos!;
  if (datos.recibido || !esEnvioAKambista(datos)) return datos;

  const { data } = await db
    .from("eventos_entrada")
    .select("id, datos")
    .eq("banco", BANCO_BOLETAS)
    .eq("estado", "pendiente")
    .not("datos", "is", null);
  for (const b of (data ?? []) as { id: number; datos: DatosBoleta }[]) {
    const recibido = recibidoSegunBoleta(datos, b.datos);
    if (recibido === null) continue;
    await actualizarEvento(db, b.id, "registrado", `Completó el cambio del correo #${evento.id}.`);
    return guardarRecibido(db, evento, recibido);
  }
  return datos;
}

/**
 * Boleta recién recibida: busca el envío a Kambista que avisó el BCP.
 * Si está pendiente, lo completa y lo registra; si ya estaba registrado,
 * la boleta no hace falta; si aún no llega, la boleta espera.
 */
export async function procesarBoleta(
  db: SupabaseClient,
  boleta: { id: number; datos: DatosBoleta },
): Promise<ResultadoProceso> {
  const desde = new Date(Date.parse(boleta.datos.fecha) - 4 * 86_400_000).toISOString();
  const { data } = await db
    .from("eventos_entrada")
    .select("*")
    .eq("banco", "BCP")
    .eq("formato", "transferencia_terceros")
    .gte("recibido_en", desde)
    .order("recibido_en");
  const envios = ((data ?? []) as EventoEntrada[]).filter(
    (e) => e.datos && esEnvioAKambista(e.datos) && recibidoSegunBoleta(e.datos, boleta.datos) !== null,
  );

  const pendiente = envios.find((e) => e.estado === "pendiente" && !e.datos!.recibido);
  if (pendiente) {
    const recibido = recibidoSegunBoleta(pendiente.datos!, boleta.datos)!;
    const motivo = `Completó el cambio del correo #${pendiente.id}.`;
    await actualizarEvento(db, boleta.id, "registrado", motivo);
    const datos = await guardarRecibido(db, pendiente, recibido);
    const resultado = await procesarEvento(db, { ...pendiente, datos });
    return { ...resultado, motivo: resultado.motivo ?? motivo };
  }

  if (envios.length) {
    const motivo = `El cambio ya estaba registrado (correo #${envios[0].id}).`;
    await actualizarEvento(db, boleta.id, "descartado", motivo);
    return { estado: "descartado", motivo };
  }

  const motivo = "Esperando el correo del BCP de este cambio.";
  await actualizarEvento(db, boleta.id, "pendiente", motivo);
  return { estado: "pendiente", motivo };
}

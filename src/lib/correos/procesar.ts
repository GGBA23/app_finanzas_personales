import type { SupabaseClient } from "@supabase/supabase-js";
import { validarTransaccion } from "@/lib/validaciones";
import type {
  Categoria,
  Cuenta,
  EventoEntrada,
  Identificador,
  ReglaCategoria,
  TipoTransaccion,
} from "@/lib/tipos";
import { normalizar, type DatosCorreo, type ReferenciaCuenta } from "./parser";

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
  fecha: string;
  descripcion: string | null;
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
};

export function describirReferencia(ref: ReferenciaCuenta) {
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
    faltantes.push(`${describirReferencia(datos.origen)} no está asociada a ninguna cuenta.`);
  }

  // Una transferencia "a terceros" hacia una cuenta tuya es, para la app,
  // una transferencia entre tus cuentas.
  const destino = datos.destino ? buscarCuenta(datos.destino, ctx) : null;
  const tipo: TipoTransaccion =
    datos.formato === "transferencia_propia" ||
    (datos.formato === "transferencia_terceros" && destino)
      ? "transferencia"
      : "gasto";

  if (tipo === "transferencia" && !destino && datos.destino) {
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

  if (origen && origen.moneda !== datos.moneda) {
    faltantes.push(
      `El monto viene en ${datos.moneda}, pero ${origen.nombre} es una cuenta en ${origen.moneda}.`,
    );
  }
  if (tipo === "transferencia" && origen && destino && origen.moneda !== destino.moneda) {
    faltantes.push("La transferencia cruza monedas: falta el tipo de cambio.");
  }
  for (const c of [origen, destino]) {
    if (c && !c.activa) faltantes.push(`La cuenta ${c.nombre} está archivada.`);
  }

  const descripcion =
    datos.formato === "consumo_debito"
      ? datos.contraparte
      : tipo === "gasto" && datos.contraparte
        ? `Transferencia a ${datos.contraparte}`
        : null;

  return {
    tipo,
    cuentaId: origen?.id ?? null,
    destinoId: tipo === "transferencia" ? (destino?.id ?? null) : null,
    categoriaId,
    monto: datos.monto,
    fecha: datos.fecha,
    descripcion,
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
  p: Omit<Propuesta, "faltantes">,
  ctx: Pick<Contexto, "cuentas">,
  tipoCambio: number | null = null,
): Promise<ResultadoProceso> {
  const { errores } = validarTransaccion(
    {
      tipo: p.tipo,
      cuenta_id: p.cuentaId,
      cuenta_destino_id: p.destinoId,
      categoria_id: p.categoriaId,
      monto: p.monto,
      tipo_cambio: tipoCambio,
      fecha: p.fecha,
    },
    ctx.cuentas,
  );
  if (errores.length) {
    const motivo = errores.join(" ");
    await actualizarEvento(db, evento.id, "pendiente", motivo);
    return { estado: "pendiente", motivo };
  }

  const origen = ctx.cuentas.find((c) => c.id === p.cuentaId)!;
  const { data, error } = await db
    .from("transacciones")
    .insert({
      tipo: p.tipo,
      cuenta_id: p.cuentaId,
      cuenta_destino_id: p.destinoId,
      categoria_id: p.categoriaId,
      monto: p.monto,
      moneda: origen.moneda,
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

  const contexto = ctx ?? (await cargarContexto(db));
  const propuesta = proponer(evento.datos, contexto);

  if (propuesta.faltantes.length) {
    const motivo = propuesta.faltantes.join(" ");
    await actualizarEvento(db, evento.id, "pendiente", motivo);
    return { estado: "pendiente", motivo };
  }
  return registrar(db, evento, propuesta, contexto);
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

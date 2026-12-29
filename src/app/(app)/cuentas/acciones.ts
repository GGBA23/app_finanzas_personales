"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { procesarPendientes } from "@/lib/correos/procesar";
import {
  ETIQUETA_IDENTIFICADOR,
  digitosDe,
  MONEDAS,
  identificadoresPermitidos,
  BANCOS,
  leerTarjeta,
  type Banco,
  type DatosTarjeta,
  type Moneda,
  type TipoCuenta,
  type TipoIdentificador,
} from "@/lib/tipos";

export type EstadoCuenta = { error: string | null };

const TIPOS: TipoCuenta[] = ["debito", "efectivo", "ahorro", "tarjeta_credito"];
/** Banco por defecto de los números (las cuentas de antes de la migración 05 son del BCP). */
const BANCO_POR_DEFECTO: Banco = "BCP";

function numeroOpcional(v: FormDataEntryValue | null): number | null {
  const s = String(v ?? "").trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

type NuevoIdentificador = {
  tipo: TipoIdentificador;
  ultimos_digitos: string;
  tarjeta: DatosTarjeta;
};

/** Solo los datos de tarjeta con valor viajan a la base: así anda aunque falte una migración. */
function soloConValor(t: DatosTarjeta) {
  return Object.fromEntries(Object.entries(t).filter(([, v]) => v !== null));
}

function filaIdentificador(i: NuevoIdentificador, cuentaId: number, banco: Banco) {
  return {
    tipo: i.tipo,
    ultimos_digitos: i.ultimos_digitos,
    ...soloConValor(i.tarjeta),
    cuenta_id: cuentaId,
    banco,
  };
}

function mensajeErrorColumna(mensaje: string) {
  return /column .*(red|categoria|programa|banco)/i.test(mensaje)
    ? "Faltan migraciones: ejecuta sql/04-red-tarjetas.sql y sql/05-banco-y-modelo-tarjeta.sql en Supabase."
    : mensaje;
}

function bancoDe(cuenta: { banco?: Banco | null }): Banco {
  return cuenta.banco ?? BANCO_POR_DEFECTO;
}

/**
 * Valida los números a asociar: formato, que correspondan al tipo de cuenta,
 * que no se repitan entre sí ni estén ya usados por otra cuenta.
 */
async function validarIdentificadores(
  supabase: SupabaseClient,
  tipoCuenta: TipoCuenta,
  banco: Banco,
  lista: NuevoIdentificador[],
): Promise<string | null> {
  const permitidos = identificadoresPermitidos(tipoCuenta);
  const vistos = new Set<string>();

  for (const i of lista) {
    if (!permitidos.includes(i.tipo)) {
      return `Una cuenta de este tipo no lleva "${ETIQUETA_IDENTIFICADOR[i.tipo]}".`;
    }
    if (!new RegExp(`^\\d{${digitosDe(i.tipo)}}$`).test(i.ultimos_digitos)) {
      return i.tipo === "yape"
        ? "Para Yape van los últimos 3 dígitos de tu celular."
        : "Cada número asociado debe tener exactamente 4 dígitos.";
    }
    const clave = `${i.tipo}:${i.ultimos_digitos}`;
    if (vistos.has(clave)) return `Repetiste ****${i.ultimos_digitos}.`;
    vistos.add(clave);
  }
  if (!lista.length) return null;

  const { data } = await supabase
    .from("cuenta_identificadores")
    .select("tipo, ultimos_digitos, cuenta:cuentas (nombre)")
    .eq("banco", banco)
    .in("ultimos_digitos", lista.map((i) => i.ultimos_digitos));

  for (const existente of (data ?? []) as unknown as {
    tipo: TipoIdentificador;
    ultimos_digitos: string;
    cuenta: { nombre: string } | null;
  }[]) {
    if (lista.some((i) => i.tipo === existente.tipo && i.ultimos_digitos === existente.ultimos_digitos)) {
      return `${ETIQUETA_IDENTIFICADOR[existente.tipo]} ****${existente.ultimos_digitos} ya está asociada a "${existente.cuenta?.nombre ?? "otra cuenta"}".`;
    }
  }
  return null;
}

function leerIdentificadores(formData: FormData, banco: Banco | null): NuevoIdentificador[] {
  const tipos = formData.getAll("ident_tipo").map(String);
  const digitos = formData.getAll("ident_digitos").map((d) => String(d).trim());
  const redes = formData.getAll("ident_red");
  return tipos
    .map((tipo, i) => ({
      tipo: tipo as TipoIdentificador,
      ultimos_digitos: digitos[i] ?? "",
      tarjeta: leerTarjeta(redes[i], tipo as TipoIdentificador, banco),
    }))
    .filter((i) => i.ultimos_digitos !== "");
}

export async function crearCuenta(
  _previo: EstadoCuenta,
  formData: FormData,
): Promise<EstadoCuenta> {
  const nombre = String(formData.get("nombre") ?? "").trim();
  const tipo = String(formData.get("tipo") ?? "") as TipoCuenta;
  const moneda = String(formData.get("moneda") ?? "") as Moneda;
  const esTarjeta = tipo === "tarjeta_credito";
  // El efectivo no es de ningún banco.
  const banco =
    tipo === "efectivo" ? null : (String(formData.get("banco") ?? "") as Banco);

  const saldoInicial = esTarjeta ? 0 : (numeroOpcional(formData.get("saldo_inicial")) ?? 0);
  const limiteCredito = numeroOpcional(formData.get("limite_credito"));
  const fechaCorte = numeroOpcional(formData.get("fecha_corte"));
  const fechaPago = numeroOpcional(formData.get("fecha_pago"));

  if (!nombre) return { error: "Ponle un nombre a la cuenta." };
  if (!TIPOS.includes(tipo)) return { error: "Elige el tipo de cuenta." };
  if (!MONEDAS.includes(moneda)) return { error: "Elige la moneda." };
  if (banco !== null && !BANCOS.some((b) => b.valor === banco)) {
    return { error: "Elige el banco de la cuenta." };
  }

  if (esTarjeta) {
    // chk_tarjeta_credito_campos
    if (!limiteCredito || limiteCredito <= 0) {
      return { error: "Una tarjeta de crédito necesita un límite de crédito mayor a cero." };
    }
    for (const [campo, valor] of [
      ["fecha de corte", fechaCorte],
      ["fecha de pago", fechaPago],
    ] as const) {
      if (valor !== null && (valor < 1 || valor > 31 || !Number.isInteger(valor))) {
        return { error: `La ${campo} debe ser un día del mes entre 1 y 31.` };
      }
    }
  }

  const supabase = await createClient();
  const identificadores = leerIdentificadores(formData, banco);
  const errorIdent = await validarIdentificadores(
    supabase,
    tipo,
    banco ?? BANCO_POR_DEFECTO,
    identificadores,
  );
  if (errorIdent) return { error: errorIdent };

  const { data: cuenta, error } = await supabase
    .from("cuentas")
    .insert({
      nombre,
      tipo,
      moneda,
      saldo_inicial: saldoInicial,
      limite_credito: esTarjeta ? limiteCredito : null,
      fecha_corte: esTarjeta ? fechaCorte : null,
      fecha_pago: esTarjeta ? fechaPago : null,
      ...(banco ? { banco } : {}),
    })
    .select("id")
    .single();

  if (error) return { error: `No se pudo crear la cuenta: ${mensajeErrorColumna(error.message)}` };

  if (identificadores.length) {
    const { error: errorInsert } = await supabase.from("cuenta_identificadores").insert(
      identificadores.map((i) => filaIdentificador(i, cuenta.id, banco ?? BANCO_POR_DEFECTO)),
    );
    if (errorInsert) {
      // Sin movimientos todavía: se deshace la cuenta para no dejarla a medias.
      await supabase.from("cuentas").delete().eq("id", cuenta.id);
      return {
        error: `No se pudieron guardar los números asociados: ${mensajeErrorColumna(errorInsert.message)}`,
      };
    }
    await procesarPendientes(supabase);
  }

  revalidatePath("/cuentas");
  revalidatePath("/");
  redirect("/cuentas");
}

export async function alternarActiva(formData: FormData) {
  const id = Number(formData.get("id"));
  const activa = String(formData.get("activa")) === "true";
  if (!Number.isFinite(id)) return;

  const supabase = await createClient();
  await supabase.from("cuentas").update({ activa: !activa }).eq("id", id);

  revalidatePath(`/cuentas/${id}`);
  revalidatePath("/cuentas");
  revalidatePath("/");
}

export async function agregarIdentificador(
  _previo: EstadoCuenta,
  formData: FormData,
): Promise<EstadoCuenta> {
  const cuentaId = Number(formData.get("cuenta_id"));
  const tipo = String(formData.get("tipo")) as TipoIdentificador;

  const supabase = await createClient();
  // select("*"): funciona tenga o no la columna banco (migración 05).
  const { data: cuenta } = await supabase
    .from("cuentas")
    .select("*")
    .eq("id", cuentaId)
    .maybeSingle();
  if (!cuenta) return { error: "La cuenta no existe." };
  const banco = bancoDe(cuenta);

  const nuevo: NuevoIdentificador = {
    tipo,
    ultimos_digitos: String(formData.get("ultimos_digitos") ?? "").trim(),
    tarjeta: leerTarjeta(formData.get("red"), tipo, banco),
  };

  const errorIdent = await validarIdentificadores(supabase, cuenta.tipo as TipoCuenta, banco, [nuevo]);
  if (errorIdent) return { error: errorIdent };

  const { error } = await supabase
    .from("cuenta_identificadores")
    .insert(filaIdentificador(nuevo, cuentaId, banco));
  if (error) return { error: `No se pudo guardar: ${mensajeErrorColumna(error.message)}` };

  // Correos que esperaban este número se registran ahora.
  await procesarPendientes(supabase);

  revalidatePath(`/cuentas/${cuentaId}`);
  revalidatePath("/revisar");
  revalidatePath("/");
  return { error: null };
}

export async function eliminarIdentificador(formData: FormData) {
  const id = Number(formData.get("id"));
  const cuentaId = Number(formData.get("cuenta_id"));
  if (!Number.isFinite(id)) return;

  const supabase = await createClient();
  await supabase.from("cuenta_identificadores").delete().eq("id", id);
  revalidatePath(`/cuentas/${cuentaId}`);
}

export type EstadoTarjetas = { error: string | null; guardado: boolean };

/**
 * Guarda el modelo o la red de las tarjetas de una cuenta (campos red_<id> y
 * tipo_<id>, con valores "modelo:…" o "red:…").
 */
export async function guardarTarjetas(
  _previo: EstadoTarjetas,
  formData: FormData,
): Promise<EstadoTarjetas> {
  const cuentaId = Number(formData.get("cuenta_id"));
  const supabase = await createClient();
  const { data: cuenta } = await supabase
    .from("cuentas")
    .select("*")
    .eq("id", cuentaId)
    .maybeSingle();
  if (!cuenta) return { error: "La cuenta no existe.", guardado: false };
  const banco = bancoDe(cuenta);

  const cambios = [...formData.keys()]
    .filter((k) => k.startsWith("red_"))
    .map((k) => {
      const id = Number(k.slice(4));
      const tipo = String(formData.get(`tipo_${id}`)) as TipoIdentificador;
      return { id, tarjeta: leerTarjeta(formData.get(k), tipo, banco) };
    })
    .filter((c) => Number.isFinite(c.id));

  for (const c of cambios) {
    const conModelo = c.tarjeta.programa !== null || c.tarjeta.categoria !== null;
    // Sin modelo solo se escribe la red: así basta la migración 04.
    let { error } = await supabase
      .from("cuenta_identificadores")
      .update(conModelo ? c.tarjeta : { red: c.tarjeta.red })
      .eq("id", c.id)
      .eq("cuenta_id", cuentaId);
    // Si tenía un modelo antes, se le quita (sin la migración 05 no hay nada que quitar).
    if (!error && !conModelo) {
      ({ error } = await supabase
        .from("cuenta_identificadores")
        .update({ categoria: null, programa: null })
        .eq("id", c.id)
        .or("programa.not.is.null,categoria.not.is.null"));
      if (error && /column/i.test(error.message)) error = null;
    }
    if (error) {
      return { error: `No se pudo guardar: ${mensajeErrorColumna(error.message)}`, guardado: false };
    }
  }

  revalidatePath(`/cuentas/${cuentaId}`);
  revalidatePath("/cuentas");
  return { error: null, guardado: true };
}

/**
 * Edita lo que se puede cambiar sin tocar el historial: nombre y, en una
 * tarjeta, límite de crédito, días de corte y de pago, y saldo anterior. Tipo, moneda y saldo
 * inicial no se editan: cambiarían el sentido de los movimientos ya registrados.
 */
export async function editarCuenta(
  _previo: EstadoCuenta,
  formData: FormData,
): Promise<EstadoCuenta> {
  const id = Number(formData.get("cuenta_id"));
  const nombre = String(formData.get("nombre") ?? "").trim();
  if (!Number.isInteger(id)) return { error: "La cuenta no existe." };
  if (!nombre) return { error: "Ponle un nombre a la cuenta." };

  const supabase = await createClient();
  const { data: cuenta } = await supabase.from("cuentas").select("id, tipo").eq("id", id).maybeSingle();
  if (!cuenta) return { error: "La cuenta no existe." };

  const cambios: Record<string, string | number | null> = { nombre };
  if (cuenta.tipo === "tarjeta_credito") {
    const limite = numeroOpcional(formData.get("limite_credito"));
    if (!limite || limite <= 0) {
      return { error: "Una tarjeta de crédito necesita un límite de crédito mayor a cero." };
    }
    cambios.limite_credito = limite;
    for (const [campo, etiqueta] of [
      ["fecha_corte", "fecha de corte"],
      ["fecha_pago", "fecha de pago"],
    ] as const) {
      const valor = numeroOpcional(formData.get(campo));
      if (valor !== null && (valor < 1 || valor > 31 || !Number.isInteger(valor))) {
        return { error: `La ${etiqueta} debe ser un día del mes entre 1 y 31.` };
      }
      cambios[campo] = valor;
    }
    // Solo llegan si la migración 08 ya se ejecutó (el formulario los muestra entonces).
    for (const campo of ["deuda_anterior", "deuda_anterior_secundaria"]) {
      if (!formData.has(campo)) continue;
      const valor = numeroOpcional(formData.get(campo)) ?? 0;
      if (valor < 0) return { error: "El saldo anterior no puede ser negativo." };
      cambios[campo] = valor;
    }
  }

  const { error } = await supabase.from("cuentas").update(cambios).eq("id", id);
  if (error) return { error: `No se pudo guardar: ${error.message}` };

  revalidatePath("/");
  revalidatePath("/cuentas");
  revalidatePath(`/cuentas/${id}`);
  redirect(`/cuentas/${id}`);
}

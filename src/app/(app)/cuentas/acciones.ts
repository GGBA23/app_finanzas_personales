"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { procesarPendientes } from "@/lib/correos/procesar";
import {
  ETIQUETA_IDENTIFICADOR,
  MONEDAS,
  identificadoresPermitidos,
  type Moneda,
  type TipoCuenta,
  type TipoIdentificador,
} from "@/lib/tipos";

export type EstadoCuenta = { error: string | null };

const TIPOS: TipoCuenta[] = ["debito", "efectivo", "ahorro", "tarjeta_credito"];
const BANCO = "BCP";

function numeroOpcional(v: FormDataEntryValue | null): number | null {
  const s = String(v ?? "").trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

type NuevoIdentificador = { tipo: TipoIdentificador; ultimos_digitos: string };

/**
 * Valida los números a asociar: formato, que correspondan al tipo de cuenta,
 * que no se repitan entre sí ni estén ya usados por otra cuenta.
 */
async function validarIdentificadores(
  supabase: SupabaseClient,
  tipoCuenta: TipoCuenta,
  lista: NuevoIdentificador[],
): Promise<string | null> {
  const permitidos = identificadoresPermitidos(tipoCuenta);
  const vistos = new Set<string>();

  for (const i of lista) {
    if (!permitidos.includes(i.tipo)) {
      return `Una cuenta de este tipo no lleva "${ETIQUETA_IDENTIFICADOR[i.tipo]}".`;
    }
    if (!/^\d{4}$/.test(i.ultimos_digitos)) {
      return "Cada número asociado debe tener exactamente 4 dígitos.";
    }
    const clave = `${i.tipo}:${i.ultimos_digitos}`;
    if (vistos.has(clave)) return `Repetiste ****${i.ultimos_digitos}.`;
    vistos.add(clave);
  }
  if (!lista.length) return null;

  const { data } = await supabase
    .from("cuenta_identificadores")
    .select("tipo, ultimos_digitos, cuenta:cuentas (nombre)")
    .eq("banco", BANCO)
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

function leerIdentificadores(formData: FormData): NuevoIdentificador[] {
  const tipos = formData.getAll("ident_tipo").map(String);
  const digitos = formData.getAll("ident_digitos").map((d) => String(d).trim());
  return tipos
    .map((tipo, i) => ({ tipo: tipo as TipoIdentificador, ultimos_digitos: digitos[i] ?? "" }))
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

  const saldoInicial = esTarjeta ? 0 : (numeroOpcional(formData.get("saldo_inicial")) ?? 0);
  const limiteCredito = numeroOpcional(formData.get("limite_credito"));
  const fechaCorte = numeroOpcional(formData.get("fecha_corte"));
  const fechaPago = numeroOpcional(formData.get("fecha_pago"));

  if (!nombre) return { error: "Ponle un nombre a la cuenta." };
  if (!TIPOS.includes(tipo)) return { error: "Elige el tipo de cuenta." };
  if (!MONEDAS.includes(moneda)) return { error: "Elige la moneda." };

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
  const identificadores = leerIdentificadores(formData);
  const errorIdent = await validarIdentificadores(supabase, tipo, identificadores);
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
    })
    .select("id")
    .single();

  if (error) return { error: `No se pudo crear la cuenta: ${error.message}` };

  if (identificadores.length) {
    const { error: errorInsert } = await supabase.from("cuenta_identificadores").insert(
      identificadores.map((i) => ({ ...i, cuenta_id: cuenta.id, banco: BANCO })),
    );
    if (errorInsert) {
      // Sin movimientos todavía: se deshace la cuenta para no dejarla a medias.
      await supabase.from("cuentas").delete().eq("id", cuenta.id);
      return { error: `No se pudieron guardar los números asociados: ${errorInsert.message}` };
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

  revalidatePath("/cuentas");
  revalidatePath("/");
}

export async function agregarIdentificador(
  _previo: EstadoCuenta,
  formData: FormData,
): Promise<EstadoCuenta> {
  const cuentaId = Number(formData.get("cuenta_id"));
  const nuevo: NuevoIdentificador = {
    tipo: String(formData.get("tipo")) as TipoIdentificador,
    ultimos_digitos: String(formData.get("ultimos_digitos") ?? "").trim(),
  };

  const supabase = await createClient();
  const { data: cuenta } = await supabase
    .from("cuentas")
    .select("id, tipo")
    .eq("id", cuentaId)
    .maybeSingle();
  if (!cuenta) return { error: "La cuenta no existe." };

  const errorIdent = await validarIdentificadores(supabase, cuenta.tipo as TipoCuenta, [nuevo]);
  if (errorIdent) return { error: errorIdent };

  const { error } = await supabase
    .from("cuenta_identificadores")
    .insert({ ...nuevo, cuenta_id: cuentaId, banco: BANCO });
  if (error) return { error: `No se pudo guardar: ${error.message}` };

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

"use server";

import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import {
  cargarContexto,
  describirReferencia,
  BANCOS_MOVIMIENTOS,
  procesarEvento,
  procesarPendientes,
  registrar,
} from "@/lib/correos/procesar";
import type { ReferenciaCuenta } from "@/lib/correos/parser";
import { casaDeCambio } from "@/lib/correos/casas-cambio";
import { leerCorreo } from "@/lib/correos/leer";
import { monedaDeLlegada } from "@/lib/validaciones";
import {
  identificadoresPermitidos,
  MONEDAS_TARJETA,
  type EventoEntrada,
  type TipoTransaccion,
} from "@/lib/tipos";

export type EstadoRevision = {
  ok: boolean;
  error: string | null;
  mensaje: string | null;
};

function numero(v: FormDataEntryValue | null): number | null {
  const s = String(v ?? "").trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function revalidar() {
  for (const ruta of ["/", "/revisar", "/transacciones", "/cuentas"]) revalidatePath(ruta);
}

async function asociarNumero(
  db: SupabaseClient,
  ref: ReferenciaCuenta,
  cuentaId: number,
): Promise<string | null> {
  const { data: cuenta } = await db.from("cuentas").select("tipo, nombre").eq("id", cuentaId).single();
  if (!cuenta) return "La cuenta elegida no existe.";
  if (!identificadoresPermitidos(cuenta.tipo).includes(ref.tipo)) {
    return `${describirReferencia(ref)} no se puede asociar a "${cuenta.nombre}" por su tipo de cuenta.`;
  }
  const { error } = await db.from("cuenta_identificadores").insert({
    cuenta_id: cuentaId,
    tipo: ref.tipo,
    ultimos_digitos: ref.digitos,
    banco: "BCP",
  });
  if (error?.code === "23505") {
    return `${describirReferencia(ref)} ya está asociada a otra cuenta. Revísalo en Cuentas.`;
  }
  return error ? `No se pudo asociar el número: ${error.message}` : null;
}

export async function confirmarEvento(
  _previo: EstadoRevision,
  formData: FormData,
): Promise<EstadoRevision> {
  const falla = (error: string): EstadoRevision => ({ ok: false, error, mensaje: null });

  const eventoId = numero(formData.get("evento_id"));
  const tipo = String(formData.get("tipo")) as TipoTransaccion;
  const cuentaId = numero(formData.get("cuenta_id"));
  const destinoId = tipo === "transferencia" ? numero(formData.get("cuenta_destino_id")) : null;
  const categoriaId = tipo === "gasto" ? numero(formData.get("categoria_id")) : null;
  const recibido = numero(formData.get("monto_recibido"));
  const recordarOrigen = formData.get("recordar_origen") === "on";
  const recordarDestino = formData.get("recordar_destino") === "on";
  const recordarRegla = formData.get("recordar_regla") === "on";
  const patron = String(formData.get("patron") ?? "").trim();
  const descripcionEscrita = String(formData.get("descripcion") ?? "").trim().slice(0, 140);

  if (!eventoId) return falla("Falta el evento.");
  if (tipo !== "gasto" && tipo !== "transferencia") return falla("Tipo de movimiento inválido.");

  const db = await createClient();
  const { data } = await db.from("eventos_entrada").select("*").eq("id", eventoId).single();
  const evento = data as EventoEntrada | null;
  if (!evento?.datos) return falla("Este correo no tiene datos que registrar.");
  if (evento.estado === "registrado") return falla("Este correo ya fue registrado.");

  const ctx = await cargarContexto(db);

  if (tipo === "gasto") {
    const categoria = ctx.categorias.find((c) => c.id === categoriaId);
    if (!categoria) return falla("Elige una categoría.");
    if (categoria.tipo !== "gasto") return falla("Esa categoría no es de gasto.");
  }

  const origen = ctx.cuentas.find((c) => c.id === cuentaId);
  const destino = ctx.cuentas.find((c) => c.id === destinoId);
  // Pagar la tarjeta: se paga la deuda en la moneda que sale (cuenta en dólares → deuda en dólares).
  const monedaDestino =
    tipo === "transferencia" &&
    destino?.tipo === "tarjeta_credito" &&
    MONEDAS_TARJETA.includes(evento.datos.moneda)
      ? evento.datos.moneda
      : null;
  const llegada = destino ? monedaDeLlegada(destino, monedaDestino) : null;
  const cruzaMonedas = tipo === "transferencia" && origen && destino && origen.moneda !== llegada;
  // Se pide lo que llegó (dato que tienes a mano) y de ahí sale el tipo de cambio.
  if (cruzaMonedas && !(recibido && recibido > 0)) {
    return falla(`Indica cuánto llegó a ${destino.nombre} en ${llegada}.`);
  }
  const tipoCambio = cruzaMonedas && recibido ? recibido / evento.datos.monto : null;

  // Primero lo que se recuerda: si falla, no se registra nada a medias.
  if (recordarOrigen && cuentaId) {
    const error = await asociarNumero(db, evento.datos.origen, cuentaId);
    if (error) return falla(error);
  }
  if (recordarDestino && destinoId && evento.datos.destino && !casaDeCambio(evento.datos.contraparte)) {
    const error = await asociarNumero(db, evento.datos.destino, destinoId);
    if (error) return falla(error);
  }
  if (recordarRegla && categoriaId && patron.length >= 2) {
    const { error } = await db
      .from("reglas_categoria")
      .upsert({ patron, categoria_id: categoriaId }, { onConflict: "patron" });
    if (error) return falla(`No se pudo guardar la regla: ${error.message}`);
  }

  const resultado = await registrar(
    db,
    evento,
    {
      tipo,
      cuentaId,
      destinoId,
      categoriaId,
      monto: evento.datos.monto,
      moneda: evento.datos.moneda,
      monedaDestino,
      fecha: evento.datos.fecha,
      descripcion:
        descripcionEscrita ||
        (evento.datos.formato === "consumo_debito" ||
        evento.datos.formato === "consumo_credito" ||
        evento.datos.formato === "pago_servicio"
          ? evento.datos.contraparte
          : evento.datos.formato === "yapeo"
            ? evento.datos.contraparte
              ? `Yape a ${evento.datos.contraparte}`
              : "Yapeo"
            : evento.datos.formato === "pago_tarjeta"
              ? "Pago de tarjeta"
              : cruzaMonedas && evento.datos.contraparte
                ? `Cambio de moneda en ${evento.datos.contraparte}`
                : tipo === "gasto" && evento.datos.contraparte
                  ? `Transferencia a ${evento.datos.contraparte}`
                  : null),
    },
    ctx,
    tipoCambio,
  );

  if (resultado.estado === "descartado") {
    revalidar();
    return { ok: true, error: null, mensaje: `No se registró. ${resultado.motivo}` };
  }
  if (resultado.estado !== "registrado") return falla(resultado.motivo ?? "No se pudo registrar.");

  // Lo recién aprendido puede destrabar otros correos pendientes.
  const { registrados } = await procesarPendientes(db);
  revalidar();
  return {
    ok: true,
    error: null,
    mensaje:
      registrados > 0
        ? `Registrado. Con lo que guardaste se registraron ${registrados} correo${registrados === 1 ? "" : "s"} más.`
        : "Registrado.",
  };
}

export async function descartarEvento(formData: FormData) {
  const id = numero(formData.get("evento_id"));
  if (!id) return;
  const db = await createClient();
  await db
    .from("eventos_entrada")
    .update({ estado: "descartado", actualizado_en: new Date().toISOString() })
    .eq("id", id);
  revalidar();
}

/**
 * Vuelve a leer un correo que no se pudo leer (por ejemplo, un formato que la
 * app aprendió después) y, si ahora se entiende, intenta registrarlo.
 */
export async function releerEvento(formData: FormData) {
  const id = numero(formData.get("evento_id"));
  if (!id) return;
  const db = await createClient();
  const { data } = await db.from("eventos_entrada").select("*").eq("id", id).single();
  const evento = data as EventoEntrada | null;
  if (!evento?.texto || evento.estado !== "error" || !BANCOS_MOVIMIENTOS.includes(evento.banco)) return;

  const lectura = leerCorreo(evento.banco, evento.texto);
  const ahora = new Date().toISOString();
  if (!lectura.ok) {
    await db
      .from("eventos_entrada")
      .update({ motivo: lectura.motivo, actualizado_en: ahora })
      .eq("id", id);
    return revalidar();
  }

  const { data: leido, error } = await db
    .from("eventos_entrada")
    .update({
      formato: lectura.datos.formato,
      numero_operacion: lectura.datos.numeroOperacion,
      datos: lectura.datos,
      estado: "pendiente",
      motivo: null,
      actualizado_en: ahora,
    })
    .eq("id", id)
    .select("*")
    .single();
  if (error) {
    // 23505: esa operación ya llegó en otro correo.
    const motivo =
      error.code === "23505" ? "Esta operación ya se recibió en otro correo." : error.message;
    await db
      .from("eventos_entrada")
      .update({ estado: "descartado", motivo, actualizado_en: ahora })
      .eq("id", id);
    return revalidar();
  }
  await procesarEvento(db, leido as EventoEntrada);
  revalidar();
}

export async function eliminarRegla(formData: FormData) {
  const id = numero(formData.get("id"));
  if (!id) return;
  const db = await createClient();
  await db.from("reglas_categoria").delete().eq("id", id);
  revalidatePath("/revisar");
}

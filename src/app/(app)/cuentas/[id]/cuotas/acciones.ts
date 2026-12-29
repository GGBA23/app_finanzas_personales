"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { obtenerCuenta, obtenerTransaccion } from "@/lib/datos";
import { validarCompraCuotas } from "@/lib/validaciones";
import type { Moneda } from "@/lib/tipos";

export type EstadoCuotas = { errores: string[] };

function refrescar(cuentaId: number) {
  revalidatePath("/");
  revalidatePath("/cuentas");
  revalidatePath(`/cuentas/${cuentaId}`);
  revalidatePath("/transacciones");
}

export async function crearCompraCuotas(
  _previo: EstadoCuotas,
  formData: FormData,
): Promise<EstadoCuotas> {
  const texto = (campo: string) => String(formData.get(campo) ?? "").trim();
  const cuentaId = Number(texto("cuenta_id"));
  const transaccionId = Number(texto("transaccion_id")) || null;

  // Cuenta y movimiento se releen del servidor: no se confía en lo que llegó del cliente.
  const [cuenta, movimiento] = await Promise.all([
    Number.isInteger(cuentaId) ? obtenerCuenta(cuentaId) : null,
    transaccionId ? obtenerTransaccion(transaccionId) : null,
  ]);
  if (!cuenta) return { errores: ["La cuenta no existe."] };
  if (
    transaccionId &&
    (!movimiento || movimiento.tipo !== "gasto" || movimiento.cuenta_id !== cuenta.id)
  ) {
    return { errores: ["Ese movimiento no es un gasto de esta tarjeta."] };
  }

  const entrada = {
    descripcion: texto("descripcion"),
    categoria_id: Number(texto("categoria_id")) || null,
    moneda: movimiento?.moneda ?? (texto("moneda") as Moneda),
    monto_cuota: Number(texto("monto_cuota")),
    // Una compra recién registrada empieza en la primera
    actual: movimiento ? 1 : Number(texto("actual")),
    total: Number(texto("total")),
    mes: texto("primera_cuota"),
  };
  const errores = validarCompraCuotas(entrada, cuenta);
  if (errores.length) return { errores };

  const supabase = await createClient();
  const { data: categoria } = await supabase
    .from("categorias")
    .select("tipo")
    .eq("id", entrada.categoria_id!)
    .maybeSingle();
  if (categoria?.tipo !== "gasto") return { errores: ["Elige una categoría de gasto."] };

  const { error } = await supabase.from("compras_cuotas").insert({
    cuenta_id: cuenta.id,
    transaccion_id: transaccionId,
    categoria_id: entrada.categoria_id,
    descripcion: entrada.descripcion,
    moneda: entrada.moneda,
    monto_cuota: entrada.monto_cuota,
    cuotas: entrada.total - entrada.actual + 1,
    // Solo si hace falta: así lo demás funciona aunque no esté la migración 09
    ...(entrada.actual > 1 && { cuotas_pagadas: entrada.actual - 1 }),
    primera_cuota: `${entrada.mes}-01`,
  });
  if (error) {
    return {
      errores: [
        error.code === "23505"
          ? "Ese movimiento ya está en cuotas."
          : /cuotas_pagadas/.test(error.message)
            ? "Falta una migración: ejecuta sql/09-cuotas-ya-cobradas.sql en Supabase."
            : /compras_cuotas/.test(error.message)
              ? "Falta una migración: ejecuta sql/08-cuotas-y-saldo-anterior.sql en Supabase."
              : `No se pudo guardar: ${error.message}`,
      ],
    };
  }

  refrescar(cuenta.id);
  redirect(`/cuentas/${cuenta.id}`);
}

/** Quita las cuotas; si venían de un gasto registrado, ese gasto vuelve a contar completo. */
export async function eliminarCompraCuotas(formData: FormData) {
  const id = Number(formData.get("id"));
  const cuentaId = Number(formData.get("cuenta_id"));
  if (!Number.isInteger(id) || !Number.isInteger(cuentaId)) return;

  const supabase = await createClient();
  await supabase.from("compras_cuotas").delete().eq("id", id).eq("cuenta_id", cuentaId);
  refrescar(cuentaId);
}

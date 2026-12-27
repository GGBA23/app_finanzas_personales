"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { obtenerCreditoDeCuenta, obtenerCuentas } from "@/lib/datos";
import { advertenciaCredito, monedaDeLlegada, validarTransaccion } from "@/lib/validaciones";
import { MONEDAS, type Moneda, type TipoTransaccion } from "@/lib/tipos";
import { instanteLima } from "@/lib/formato";

export type EstadoTransaccion = {
  ok: boolean;
  errores: string[];
  advertencia: string | null;
};

function numeroOpcional(v: FormDataEntryValue | null): number | null {
  const s = String(v ?? "").trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export async function crearTransaccion(
  _previo: EstadoTransaccion,
  formData: FormData,
): Promise<EstadoTransaccion> {
  const tipo = String(formData.get("tipo") ?? "") as TipoTransaccion;
  const cuentaId = numeroOpcional(formData.get("cuenta_id"));
  const cuentaDestinoId =
    tipo === "transferencia" ? numeroOpcional(formData.get("cuenta_destino_id")) : null;
  const categoriaId =
    tipo === "transferencia" ? null : numeroOpcional(formData.get("categoria_id"));
  const monto = numeroOpcional(formData.get("monto"));
  const tipoCambioBruto = numeroOpcional(formData.get("tipo_cambio"));
  const fechaLocal = String(formData.get("fecha") ?? "").trim();
  const descripcion = String(formData.get("descripcion") ?? "").trim() || null;
  const monedaElegida = String(formData.get("moneda") ?? "") as Moneda;
  const monedaDestinoElegida = String(formData.get("moneda_destino") ?? "") as Moneda;

  if (!["ingreso", "gasto", "transferencia"].includes(tipo)) {
    return { ok: false, errores: ["Elige el tipo de movimiento."], advertencia: null };
  }

  // Las cuentas se releen del servidor: no se confía en lo que llegó del cliente.
  const cuentas = await obtenerCuentas();
  const origen = cuentas.find((c) => c.id === cuentaId) ?? null;
  const destino = cuentas.find((c) => c.id === cuentaDestinoId) ?? null;

  // Consumo en una tarjeta bimoneda: puede ir en soles o en dólares.
  const moneda = MONEDAS.includes(monedaElegida) ? monedaElegida : (origen?.moneda ?? null);
  // Pago de tarjeta: qué deuda se paga (vacío = la de la moneda de la tarjeta).
  const monedaDestino =
    tipo === "transferencia" && MONEDAS.includes(monedaDestinoElegida) ? monedaDestinoElegida : null;
  const mismaMoneda =
    origen && destino && origen.moneda === monedaDeLlegada(destino, monedaDestino);
  const tipoCambio =
    tipo === "transferencia" && !mismaMoneda ? tipoCambioBruto : null;

  const { errores } = validarTransaccion(
    {
      tipo,
      cuenta_id: cuentaId,
      cuenta_destino_id: cuentaDestinoId,
      categoria_id: categoriaId,
      monto,
      tipo_cambio: tipoCambio,
      fecha: fechaLocal || null,
      moneda,
      moneda_destino: monedaDestino,
    },
    cuentas,
  );

  // La categoría debe corresponder al tipo (una categoría de gasto no va en un ingreso).
  if (categoriaId && errores.length === 0) {
    const supabase = await createClient();
    const { data: categoria } = await supabase
      .from("categorias")
      .select("tipo")
      .eq("id", categoriaId)
      .maybeSingle();
    if (!categoria) errores.push("La categoría elegida ya no existe.");
    else if (categoria.tipo !== tipo)
      errores.push(`Esa categoría es de ${categoria.tipo}, no de ${tipo}.`);
  }

  if (errores.length > 0 || !origen || monto === null) {
    return { ok: false, errores: errores.length ? errores : ["Revisa los datos."], advertencia: null };
  }

  // Regla 6.5: el exceso de crédito advierte, nunca bloquea.
  let advertencia: string | null = null;
  if (tipo === "gasto" && origen.tipo === "tarjeta_credito" && moneda === origen.moneda) {
    const credito = await obtenerCreditoDeCuenta(origen.id);
    if (credito) {
      advertencia = advertenciaCredito(
        monto,
        Number(credito.credito_disponible),
        origen.nombre,
      );
    }
  }

  const supabase = await createClient();
  const { error } = await supabase.from("transacciones").insert({
    tipo,
    cuenta_id: origen.id,
    cuenta_destino_id: tipo === "transferencia" ? cuentaDestinoId : null,
    categoria_id: categoriaId,
    monto,
    // Regla 5: la moneda de la cuenta de origen (o la del consumo, en una tarjeta bimoneda).
    moneda: moneda ?? origen.moneda,
    ...(monedaDestino && monedaDestino !== destino?.moneda ? { moneda_destino: monedaDestino } : {}),
    tipo_cambio: tipoCambio,
    // El servidor corre en UTC: la hora escrita es de Lima.
    fecha: instanteLima(fechaLocal).toISOString(),
    descripcion,
    origen_registro: "manual",
  });

  if (error) {
    return {
      ok: false,
      errores: [`No se pudo registrar el movimiento: ${error.message}`],
      advertencia: null,
    };
  }

  revalidatePath("/");
  revalidatePath("/cuentas");
  revalidatePath("/transacciones");

  return { ok: true, errores: [], advertencia };
}

export async function eliminarTransaccion(formData: FormData) {
  const id = Number(formData.get("id"));
  if (!Number.isFinite(id)) return;

  const supabase = await createClient();
  await supabase.from("transacciones").delete().eq("id", id);

  revalidatePath("/");
  revalidatePath("/cuentas");
  revalidatePath("/transacciones");
  // Borrado desde el detalle: esa página ya no existe.
  if (formData.get("volver") === "1") redirect("/transacciones");
}

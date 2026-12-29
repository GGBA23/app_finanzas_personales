import { notFound, redirect } from "next/navigation";
import {
  obtenerCategorias,
  obtenerComprasCuotas,
  obtenerCuenta,
  obtenerIdentificadores,
  obtenerTransaccion,
} from "@/lib/datos";
import { fechaDia } from "@/lib/formato";
import { cierreDelMes, diaLima, mesDeFacturacion, sumarMeses } from "@/lib/metricas";
import { redDeTarjeta } from "@/lib/tipos";
import { EnlaceVolver } from "@/components/enlace-volver";
import { FormularioCuotas, type OpcionMes } from "./formulario-cuotas";

export const dynamic = "force-dynamic";

export default async function NuevaCompraCuotas({
  params,
  searchParams,
}: PageProps<"/cuentas/[id]/cuotas/nueva">) {
  const cuentaId = Number((await params).id);
  const movimientoId = Number((await searchParams).movimiento) || null;
  if (!Number.isInteger(cuentaId)) notFound();

  const [cuenta, identificadores, categorias, compras, movimiento] = await Promise.all([
    obtenerCuenta(cuentaId),
    obtenerIdentificadores(cuentaId),
    obtenerCategorias(),
    obtenerComprasCuotas(cuentaId),
    movimientoId ? obtenerTransaccion(movimientoId) : null,
  ]);
  if (cuenta?.tipo !== "tarjeta_credito") notFound();
  if (movimientoId && (movimiento?.tipo !== "gasto" || movimiento.cuenta_id !== cuentaId)) {
    notFound();
  }
  if (movimientoId && compras?.some((c) => c.transaccion_id === movimientoId)) {
    redirect(`/cuentas/${cuentaId}`);
  }

  const tarjeta = { ...cuenta, red: redDeTarjeta(identificadores, cuentaId) };
  const hoy = diaLima(new Date());
  const abierto = mesDeFacturacion(tarjeta, hoy);
  const cerrado = sumarMeses(abierto, -1);
  const deLaCompra = movimiento ? mesDeFacturacion(tarjeta, diaLima(movimiento.fecha)) : null;

  // Del último cierre (o del de la compra, si es más antigua) hasta dos meses más.
  const opciones: OpcionMes[] = [];
  let mes = deLaCompra && deLaCompra < cerrado ? deLaCompra : cerrado;
  for (; mes <= sumarMeses(abierto, 2); mes = sumarMeses(mes, 1)) {
    const { cierre, pago, exacto } = cierreDelMes(tarjeta, mes);
    const dia = fechaDia(pago ?? cierre, { day: "numeric", month: "long", year: "numeric" });
    opciones.push({
      mes,
      texto: `${pago ? "Pago" : "Cierre"} ${exacto ? "del" : "de alrededor del"} ${dia}`,
    });
  }
  const pagoCerrado = cierreDelMes(tarjeta, cerrado).pago;
  const sugerido = deLaCompra ?? (pagoCerrado && pagoCerrado >= hoy ? cerrado : abierto);

  return (
    <>
      <header className="mb-7">
        <EnlaceVolver href={`/cuentas/${cuenta.id}`}>{cuenta.nombre}</EnlaceVolver>
        <h1 className="mt-1 text-3xl">Compra en cuotas</h1>
      </header>

      {compras === null ? (
        <p className="aviso">
          Para usar las cuotas falta ejecutar sql/08-cuotas-y-saldo-anterior.sql en Supabase.
        </p>
      ) : (
        <FormularioCuotas
          cuenta={cuenta}
          categorias={categorias.filter((c) => c.tipo === "gasto")}
          opciones={opciones}
          sugerido={sugerido}
          movimiento={
            movimiento && {
              id: movimiento.id,
              descripcion: movimiento.descripcion,
              categoria_id: movimiento.categoria_id,
              moneda: movimiento.moneda,
              monto: Number(movimiento.monto),
            }
          }
        />
      )}
    </>
  );
}

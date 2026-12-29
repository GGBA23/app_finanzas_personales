import Link from "next/link";
import { notFound } from "next/navigation";
import { obtenerComprasCuotas, obtenerTransaccion } from "@/lib/datos";
import { fechaLarga, money, tipoCambioLegible } from "@/lib/formato";
import type { Moneda } from "@/lib/tipos";
import { EnlaceVolver } from "@/components/enlace-volver";
import { BotonEliminar } from "../boton-eliminar";

export const dynamic = "force-dynamic";

const TIPO = {
  ingreso: { etiqueta: "Ingreso", signo: "+", color: "text-ingreso" },
  gasto: { etiqueta: "Gasto", signo: "−", color: "text-gasto" },
  transferencia: { etiqueta: "Transferencia", signo: "", color: "text-marino" },
} as const;

const ORIGEN = {
  manual: "Registrado a mano",
  correo: "Registrado desde un correo",
  recurrente: "Movimiento recurrente",
  telegram: "Registrado por Telegram",
} as const;

export default async function DetalleTransaccion({ params }: PageProps<"/transacciones/[id]">) {
  const { id } = await params;
  const transaccionId = Number(id);
  if (!Number.isInteger(transaccionId)) notFound();

  const t = await obtenerTransaccion(transaccionId);
  if (!t) notFound();

  const conTarjeta = t.tipo === "gasto" && t.cuenta?.tipo === "tarjeta_credito";
  const compras = conTarjeta ? await obtenerComprasCuotas(t.cuenta_id) : null;
  const enCuotas = compras?.find((c) => c.transaccion_id === t.id);

  const tipo = TIPO[t.tipo];
  const titulo =
    t.descripcion?.trim() ||
    t.categoria?.nombre ||
    (t.tipo === "transferencia" ? "Transferencia" : "Movimiento");
  const monedaDestino = (t.moneda_destino ?? t.cuenta_destino?.moneda ?? t.moneda) as Moneda;

  const filas: [string, React.ReactNode][] = [
    ["Tipo", tipo.etiqueta],
    ["Fecha", fechaLarga(t.fecha)],
    [t.tipo === "transferencia" ? "Desde" : "Cuenta", t.cuenta?.nombre ?? "—"],
  ];
  if (t.tipo === "transferencia") {
    filas.push(["Hacia", t.cuenta_destino?.nombre ?? "—"]);
    if (t.tipo_cambio) {
      filas.push([
        t.cuenta_destino?.moneda !== monedaDestino ? "Bajó la deuda" : "Llegó",
        money(t.monto * t.tipo_cambio, monedaDestino),
      ]);
      filas.push(["Tipo de cambio", tipoCambioLegible(t.tipo_cambio, t.moneda, monedaDestino)]);
    }
  } else {
    filas.push(["Categoría", t.categoria?.nombre ?? "—"]);
  }
  if (enCuotas) {
    filas.push([
      "En cuotas",
      <Link
        key="cuotas"
        href={`/cuentas/${t.cuenta_id}`}
        className="text-turquesa-osc hover:underline"
      >
        {enCuotas.cuotas} de {money(Number(enCuotas.monto_cuota), enCuotas.moneda)}
      </Link>,
    ]);
  }
  filas.push(["Descripción", t.descripcion?.trim() || "—"]);
  filas.push(["Origen", ORIGEN[t.origen_registro] ?? t.origen_registro]);

  const e = t.evento;
  if (e) {
    filas.push(["Correo de", e.banco]);
    if (e.datos?.operacion) filas.push(["Operación", e.datos.operacion]);
    if (e.datos?.contraparte) filas.push(["Comercio o destinatario", e.datos.contraparte]);
    if (e.numero_operacion) filas.push(["N.º de operación", e.numero_operacion]);
    if (e.recibido_en) filas.push(["Correo recibido", fechaLarga(e.recibido_en)]);
  }

  return (
    <>
      <header className="mb-6">
        <EnlaceVolver href="/transacciones">Movimientos</EnlaceVolver>
        <h1 className="mt-1 text-3xl break-words">{titulo}</h1>
        <p className={`cifra font-display mt-2 text-4xl font-semibold ${tipo.color}`}>
          {tipo.signo}
          {money(t.monto, t.moneda as Moneda)}
        </p>
      </header>

      <dl className="panel divide-y divide-fondo">
        {filas.map(([etiqueta, valor]) => (
          <div key={etiqueta} className="flex items-start justify-between gap-4 px-5 py-3.5">
            <dt className="shrink-0 text-sm text-suave">{etiqueta}</dt>
            <dd className="min-w-0 text-right text-sm font-medium break-words text-marino">{valor}</dd>
          </div>
        ))}
      </dl>

      {compras && !enCuotas && (
        <Link
          href={`/cuentas/${t.cuenta_id}/cuotas/nueva?movimiento=${t.id}`}
          className="btn-secundario mt-4 w-full text-sm"
        >
          Pasar a cuotas
        </Link>
      )}

      <div className="mt-6 flex items-center justify-end gap-2 text-sm text-suave">
        Eliminar movimiento
        <BotonEliminar id={t.id} titulo={titulo} volver />
      </div>
    </>
  );
}

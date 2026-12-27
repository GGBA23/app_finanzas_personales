import Link from "next/link";
import { money, fechaCorta, tipoCambioLegible } from "@/lib/formato";
import type { Moneda } from "@/lib/tipos";
import type { TransaccionConRelaciones } from "@/lib/datos";

const MARCA = {
  ingreso: { signo: "+", color: "text-ingreso", punto: "bg-ingreso" },
  gasto: { signo: "−", color: "text-gasto", punto: "bg-gasto" },
  transferencia: { signo: "", color: "text-marino/80", punto: "bg-turquesa" },
} as const;

export function FilaTransaccion({
  t,
  accion,
}: {
  t: TransaccionConRelaciones;
  accion?: React.ReactNode;
}) {
  // Toda la fila (menos la acción) abre el detalle: en el celular el texto se corta.
  const marca = MARCA[t.tipo];
  const titulo =
    t.descripcion?.trim() ||
    t.categoria?.nombre ||
    (t.tipo === "transferencia" ? "Transferencia" : "Movimiento");

  const detalle =
    t.tipo === "transferencia"
      ? `${t.cuenta?.nombre ?? "—"} → ${t.cuenta_destino?.nombre ?? "—"}`
      : `${t.categoria?.nombre ?? "—"} · ${t.cuenta?.nombre ?? "—"}`;

  return (
    <li className="flex items-center gap-1 pr-2">
      <Link
        href={`/transacciones/${t.id}`}
        className="flex min-w-0 flex-1 items-center gap-3 py-3.5 pl-4 pr-2 transition hover:bg-marino/[0.03] active:bg-marino/5"
      >
      <span
        className={`mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full ${marca.punto}`}
        aria-hidden
      />

      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-medium text-marino">
          {titulo}
        </p>
        <p className="truncate text-xs text-suave">
          {fechaCorta(t.fecha)} · {detalle}
          {t.origen_registro !== "manual" && ` · ${t.origen_registro}`}
        </p>
      </div>

      <div className="shrink-0 text-right">
        <p className={`cifra text-[15px] font-semibold ${marca.color}`}>
          {marca.signo}
          {money(t.monto, t.moneda as Moneda)}
        </p>
        {t.tipo === "transferencia" && t.tipo_cambio && (
          <p className="cifra text-xs text-tenue">
            → {money(t.monto * t.tipo_cambio, (t.moneda_destino ?? t.cuenta_destino?.moneda ?? t.moneda) as Moneda)} ·{" "}
            {tipoCambioLegible(t.tipo_cambio, t.moneda, t.moneda_destino ?? t.cuenta_destino?.moneda ?? t.moneda)}
          </p>
        )}
      </div>
      </Link>

      {accion && <div className="shrink-0">{accion}</div>}
    </li>
  );
}

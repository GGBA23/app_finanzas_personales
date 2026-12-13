import { money, fechaCorta, tipoCambioLegible } from "@/lib/formato";
import type { Moneda } from "@/lib/tipos";
import type { TransaccionConRelaciones } from "@/lib/datos";

const MARCA = {
  ingreso: { signo: "+", color: "text-menta-400", punto: "bg-menta-400" },
  gasto: { signo: "−", color: "text-rosa-400", punto: "bg-rosa-400" },
  transferencia: { signo: "", color: "text-niebla-300", punto: "bg-ambar-400" },
} as const;

export function FilaTransaccion({
  t,
  accion,
}: {
  t: TransaccionConRelaciones;
  accion?: React.ReactNode;
}) {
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
    <li className="flex items-center gap-3 px-4 py-3.5">
      <span
        className={`mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full ${marca.punto}`}
        aria-hidden
      />

      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-medium text-niebla-100">
          {titulo}
        </p>
        <p className="truncate text-xs text-niebla-500">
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
          <p className="cifra text-xs text-niebla-700">
            → {money(t.monto * t.tipo_cambio, (t.cuenta_destino?.moneda ?? t.moneda) as Moneda)} ·{" "}
            {tipoCambioLegible(t.tipo_cambio, t.moneda, t.cuenta_destino?.moneda ?? t.moneda)}
          </p>
        )}
      </div>

      {accion && <div className="shrink-0 pl-1">{accion}</div>}
    </li>
  );
}

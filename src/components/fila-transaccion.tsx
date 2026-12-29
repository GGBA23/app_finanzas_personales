import Link from "next/link";
import { money, fechaCorta, tipoCambioLegible } from "@/lib/formato";
import type { Moneda } from "@/lib/tipos";
import type { TransaccionConRelaciones } from "@/lib/datos";

const MARCA = {
  ingreso: { signo: "+", color: "text-ingreso" },
  gasto: { signo: "−", color: "text-gasto" },
  transferencia: { signo: "", color: "text-marino/80" },
} as const;

const tituloDe = (t: TransaccionConRelaciones) =>
  t.descripcion?.trim() ||
  t.categoria?.nombre ||
  (t.tipo === "transferencia" ? "Transferencia" : "Movimiento");

/**
 * Una sola línea para el Resumen y el detalle de cuenta: lo demás está al abrirla.
 * Con `cuentaId`, una transferencia se ve desde esa cuenta: lo que le entró o salió.
 */
export function FilaCompacta({ t, cuentaId }: { t: TransaccionConRelaciones; cuentaId?: number }) {
  const marca = MARCA[t.tipo];
  const transferencia = cuentaId !== undefined && t.tipo === "transferencia";
  const llega = transferencia && t.cuenta_destino_id === cuentaId;
  const signo = transferencia ? (llega ? "+" : "−") : marca.signo;
  const monto = llega ? t.monto * (t.tipo_cambio ?? 1) : t.monto;
  const moneda = llega ? (t.moneda_destino ?? t.cuenta_destino?.moneda ?? t.moneda) : t.moneda;
  return (
    <li>
      <Link
        href={`/transacciones/${t.id}`}
        className="flex items-center gap-3 px-5 py-3 text-sm transition hover:bg-marino/[0.03] active:bg-marino/5"
      >
        <span className="flex min-w-0 flex-1 items-baseline gap-2">
          <span className="truncate font-medium text-marino">{tituloDe(t)}</span>
          <span className="shrink-0 text-xs text-suave">
            {fechaCorta(t.fecha).replace("-", " ").replace(".", "")}
          </span>
        </span>
        <span className={`cifra shrink-0 font-semibold ${marca.color}`}>
          {signo}
          {money(monto, moneda as Moneda)}
        </span>
      </Link>
    </li>
  );
}

/**
 * Movimientos de un mismo día: la fecha se escribe una sola vez. Con espacio va en
 * una columna a la izquierda; en el celular, como título. Necesita un `@container`.
 */
export function DiaDeMovimientos({
  fecha,
  children,
}: {
  fecha: string;
  children: React.ReactNode;
}) {
  return (
    <li className="@2xl:flex">
      <h2 className="bg-fondo/50 px-5 py-1.5 text-xs font-semibold text-suave first-letter:uppercase @2xl:w-28 @2xl:shrink-0 @2xl:bg-transparent @2xl:py-3 @2xl:pr-0 @2xl:font-medium">
        {fecha}
      </h2>
      <ul className="min-w-0 flex-1 divide-y divide-fondo">{children}</ul>
    </li>
  );
}

/** Un movimiento en una línea; toda la fila (menos la acción) abre el detalle. */
export function FilaTransaccion({
  t,
  accion,
}: {
  t: TransaccionConRelaciones;
  /** Aparece al pasar el mouse; en el celular se hace desde el detalle. */
  accion?: React.ReactNode;
}) {
  const marca = MARCA[t.tipo];
  const titulo = tituloDe(t);
  const transferencia = t.tipo === "transferencia";
  const categoria = transferencia ? "Transferencia" : (t.categoria?.nombre ?? "—");
  const monedaDestino = (t.moneda_destino ?? t.cuenta_destino?.moneda ?? t.moneda) as Moneda;

  return (
    <li className="group/fila flex items-center transition hover:bg-marino/[0.03]">
      <Link
        href={`/transacciones/${t.id}`}
        className="flex min-w-0 flex-1 items-center gap-3 py-2.5 pr-5 pl-5 text-sm active:bg-marino/5 @2xl:pr-1 @2xl:pl-3"
      >
        <span className="flex min-w-0 flex-1 items-baseline gap-2">
          <span className="truncate font-medium text-marino">{titulo}</span>
          {categoria !== titulo && (
            <span className="shrink-0 text-xs text-suave @2xl:hidden">{categoria}</span>
          )}
        </span>

        {transferencia ? (
          <span className="hidden w-80 shrink-0 truncate text-suave @2xl:block">
            {t.cuenta?.nombre ?? "—"} → {t.cuenta_destino?.nombre ?? "—"}
          </span>
        ) : (
          <>
            <span className="hidden w-32 shrink-0 truncate text-suave @2xl:block">{categoria}</span>
            <span className="hidden w-45 shrink-0 truncate text-suave @2xl:block">
              {t.cuenta?.nombre ?? "—"}
            </span>
          </>
        )}

        <span
          className={`cifra shrink-0 text-right font-semibold @2xl:w-40 ${marca.color}`}
          title={
            t.tipo_cambio ? tipoCambioLegible(t.tipo_cambio, t.moneda, monedaDestino) : undefined
          }
        >
          {marca.signo}
          {money(t.monto, t.moneda as Moneda)}
          {transferencia && t.tipo_cambio && (
            <span className="hidden font-normal text-suave @2xl:inline">
              {" "}
              → {money(t.monto * t.tipo_cambio, monedaDestino)}
            </span>
          )}
        </span>
      </Link>

      {accion && (
        <div className="hidden min-w-11 shrink-0 justify-center pr-2 opacity-0 transition-opacity group-focus-within/fila:opacity-100 group-hover/fila:opacity-100 pointer-coarse:opacity-100 @2xl:flex">
          {accion}
        </div>
      )}
    </li>
  );
}

"use client";

import { useState } from "react";
import { money, simbolo } from "@/lib/formato";
import type { Moneda } from "@/lib/tipos";

/** Tope redondo del eje: 2,740 → 3,000. */
function topeRedondo(maximo: number) {
  const base = 10 ** Math.floor(Math.log10(Math.max(maximo, 1)));
  return [1, 1.5, 2, 3, 4, 5, 8, 10].map((m) => m * base).find((v) => v >= maximo) ?? 10 * base;
}

const corto = (n: number) =>
  n >= 1000 ? `${Number((n / 1000).toFixed(1))}k` : `${Number(n.toFixed(1))}`;

/** Gasto acumulado del mes contra el mes anterior, día a día. */
export function RitmoGasto({
  actual,
  anterior,
  mesActual,
  mesAnterior,
  dias,
  moneda,
}: {
  actual: number[];
  /** Vacío si no hay registros completos del mes anterior. */
  anterior: number[];
  mesActual: string;
  mesAnterior: string;
  dias: number;
  moneda: Moneda;
}) {
  const [elegido, setElegido] = useState<number | null>(null);
  const hoy = actual.length - 1;
  const i = elegido ?? hoy;

  const tope = topeRedondo(Math.max(actual[hoy] ?? 0, anterior.at(-1) ?? 0));
  const x = (d: number) => (d / (dias - 1)) * 100;
  const y = (v: number) => 100 - (v / tope) * 100;
  const trazo = (serie: number[]) =>
    serie.map((v, d) => `${d ? "L" : "M"}${x(d).toFixed(2)} ${y(v).toFixed(2)}`).join("");

  const delMesPasado = anterior.length ? anterior[Math.min(i, anterior.length - 1)] : null;
  const diferencia = i <= hoy && delMesPasado !== null ? actual[i] - delMesPasado : null;

  function mover(e: React.PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const ultimo = Math.max(hoy, anterior.length - 1);
    const d = Math.round(((e.clientX - r.left) / r.width) * (dias - 1));
    setElegido(Math.max(0, Math.min(ultimo, d)));
  }

  return (
    // El gráfico crece para llenar el alto del bloque
    <div className="flex flex-1 flex-col">
      <p className="cifra text-2xl font-bold text-marino">
        {i <= hoy ? money(actual[i], moneda) : "—"}
      </p>
      <p className="mt-0.5 min-h-5 text-xs text-suave">
        Hasta el día {i + 1}
        {delMesPasado !== null && ` · ${mesAnterior}: ${money(delMesPasado, moneda)}`}
        {diferencia !== null &&
          diferencia !== 0 &&
          ` (${money(Math.abs(diferencia), moneda)} ${diferencia > 0 ? "más" : "menos"})`}
      </p>

      {/* Con una sola línea no hay nada que distinguir */}
      {anterior.length > 0 && (
        <div className="mt-3 flex gap-4 text-xs text-suave" aria-hidden>
          <Leyenda color="border-turquesa-osc" texto={mesActual} />
          <Leyenda color="border-dashed border-tenue" texto={mesAnterior} />
        </div>
      )}

      <div className="mt-2 flex flex-1 gap-2 text-[11px] text-tenue">
        <div className="cifra flex flex-col justify-between pb-5 text-right leading-none" aria-hidden>
          <span>{corto(tope)}</span>
          <span>{corto(tope / 2)}</span>
          <span>0</span>
        </div>
        <div className="flex min-w-0 flex-1 flex-col pt-[5px]">
          <div
            role="img"
            aria-label={`Gasto acumulado en ${mesActual}: ${money(actual[hoy] ?? 0, moneda)} al día ${hoy + 1}.${
              anterior.length
                ? ` En ${mesAnterior}, a la misma fecha: ${money(anterior[Math.min(hoy, anterior.length - 1)], moneda)}.`
                : ""
            }`}
            className="relative mb-[5px] min-h-[118px] flex-1 touch-pan-y"
            onPointerMove={mover}
            onPointerDown={mover}
            onPointerLeave={() => setElegido(null)}
          >
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 h-full w-full overflow-visible"
              fill="none"
              aria-hidden
            >
              {[0, 50, 100].map((h) => (
                <path key={h} d={`M0 ${h}H100`} className="stroke-fondo" vectorEffect="non-scaling-stroke" />
              ))}
              {anterior.length > 0 && (
                <path
                  d={trazo(anterior)}
                  className="stroke-tenue"
                  strokeWidth="2"
                  strokeDasharray="3 4"
                  vectorEffect="non-scaling-stroke"
                />
              )}
              <path
                d={trazo(actual)}
                className="stroke-turquesa-osc"
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
            {elegido !== null && (
              <span className="absolute inset-y-0 w-px bg-suave/50" style={{ left: `${x(i)}%` }} />
            )}
            {i <= hoy && (
              <span
                className="absolute h-2.5 w-2.5 -translate-1/2 rounded-full bg-turquesa-osc ring-2 ring-bloque"
                style={{ left: `${x(i)}%`, top: `${y(actual[i])}%` }}
              />
            )}
          </div>
          <div className="relative mt-2 h-3 shrink-0 leading-none" aria-hidden>
            {[1, 10, 20, dias].map((d) => (
              <span
                key={d}
                className={`absolute ${d === 1 ? "" : d === dias ? "-translate-x-full" : "-translate-x-1/2"}`}
                style={{ left: `${x(d - 1)}%` }}
              >
                {d}
              </span>
            ))}
          </div>
        </div>
      </div>
      <p className="sr-only">Moneda: {simbolo(moneda)}</p>
    </div>
  );
}

function Leyenda({ color, texto }: { color: string; texto: string }) {
  return (
    <span className="flex items-center gap-1.5 first-letter:uppercase">
      <span className={`w-4 border-t-2 ${color}`} />
      <span className="first-letter:uppercase">{texto}</span>
    </span>
  );
}

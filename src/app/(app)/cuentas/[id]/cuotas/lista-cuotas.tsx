import { Ayuda } from "@/components/ayuda";
import { EnlaceVer } from "@/components/enlace-ver";
import { fechaDia, saldo } from "@/lib/formato";
import { cuotasDeCompra } from "@/lib/metricas";
import type { CompraCuotas, Cuenta } from "@/lib/tipos";
import { QuitarCuotas } from "./quitar-cuotas";

/** Compras en cuotas de una tarjeta: cuántas faltan cobrar y cuándo toca la próxima. */
export function ListaCuotas({
  tarjeta,
  compras,
  hoy,
  oculto,
}: {
  tarjeta: Cuenta & { red?: string | null };
  /** null: falta la migración 08. */
  compras: CompraCuotas[] | null;
  hoy: string;
  oculto: boolean;
}) {
  return (
    <section className="panel relative">
      <div className="flex items-center justify-between gap-3 py-3 pr-4 pl-5">
        <div className="flex items-center gap-2 text-suave">
          <h2 className="text-sm font-semibold">Compras en cuotas</h2>
          <Ayuda titulo="Compras en cuotas">
            Agrégalas para que tu deuda y tu próximo pago estén completos.
          </Ayuda>
        </div>
        {compras && <EnlaceVer href={`/cuentas/${tarjeta.id}/cuotas/nueva`}>Agregar</EnlaceVer>}
      </div>

      {compras === null ? (
        <p className="aviso mx-5 mb-5">
          Para registrar cuotas y el saldo anterior falta ejecutar
          sql/08-cuotas-y-saldo-anterior.sql en Supabase.
        </p>
      ) : (
        compras.length > 0 && (
          <ul className="divide-y divide-fondo border-t border-fondo">
            {compras.map((c) => {
              const proxima = cuotasDeCompra(c, tarjeta).find((q) => (q.pago ?? q.cierre) >= hoy);
              return (
                <li key={c.id} className="py-3 pr-2 pl-5">
                  <div className="flex items-baseline justify-between gap-3 pr-3 text-sm">
                    <p className="min-w-0 truncate font-medium text-marino">{c.descripcion}</p>
                    <p className="saldo cifra shrink-0 font-semibold text-marino">
                      {saldo(Number(c.monto_cuota), c.moneda, oculto)}
                      <span className="font-normal text-suave"> al mes</span>
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <p className="cifra min-w-0 truncate text-xs text-suave">
                      {proxima
                        ? `Cuota ${proxima.numero} de ${(c.cuotas_pagadas ?? 0) + c.cuotas} · ${proxima.pago ? "pago" : "cierre"} ${
                            proxima.exacto ? "" : "aprox. "
                          }${fechaDia(proxima.pago ?? proxima.cierre, { day: "numeric", month: "short" }).replace(".", "")}`
                        : "Terminada"}
                    </p>
                    <QuitarCuotas
                      id={c.id}
                      cuentaId={tarjeta.id}
                      descripcion={c.descripcion}
                      vuelveAGasto={c.transaccion_id !== null}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )
      )}
    </section>
  );
}

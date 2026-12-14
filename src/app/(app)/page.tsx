import Link from "next/link";
import type { Route } from "next";
import {
  contarPendientes,
  obtenerCreditos,
  obtenerCuentas,
  obtenerSaldos,
  obtenerTransacciones,
} from "@/lib/datos";
import { money, saldo } from "@/lib/formato";
import { saldosOcultos } from "@/lib/privacidad";
import { BotonSaldos } from "@/components/boton-saldos";
import { ETIQUETA_TIPO_CUENTA, type Moneda } from "@/lib/tipos";
import { FilaTransaccion } from "@/components/fila-transaccion";
import { EstadoVacio } from "@/components/estado-vacio";

export const dynamic = "force-dynamic";

export default async function Resumen() {
  const oculto = await saldosOcultos();
  const [cuentas, saldos, creditos, movimientos, pendientes] = await Promise.all([
    obtenerCuentas(),
    obtenerSaldos(),
    obtenerCreditos(),
    obtenerTransacciones({ porPagina: 6 }),
    contarPendientes(),
  ]);

  const activas = new Set(cuentas.filter((c) => c.activa).map((c) => c.id));
  const cuentaPorId = new Map(cuentas.map((c) => [c.id, c]));

  const disponibles = saldos
    .filter((s) => activas.has(s.cuenta_id))
    .sort((a, b) => Number(b.saldo_actual) - Number(a.saldo_actual));

  const tarjetas = creditos.filter((c) => activas.has(c.cuenta_id));

  // Regla 5: nunca se consolidan monedas distintas; un total por moneda.
  const totales = new Map<Moneda, number>();
  for (const s of disponibles) {
    totales.set(s.moneda, (totales.get(s.moneda) ?? 0) + Number(s.saldo_actual));
  }

  if (cuentas.length === 0) {
    return (
      <>
        <Encabezado oculto={oculto} />
        <EstadoVacio
          titulo="Todavía no hay cuentas"
          detalle="Crea tu primera cuenta con su saldo inicial. A partir de ahí, todo saldo se calcula solo con los movimientos que registres."
          cta={{ href: "/cuentas/nueva", texto: "Crear cuenta" }}
        />
      </>
    );
  }

  return (
    <>
      <Encabezado oculto={oculto} />

      {pendientes > 0 && (
        <Link
          href="/revisar"
          className="mb-6 flex items-center justify-between gap-3 rounded-2xl border border-ambar-500/30 bg-ambar-500/10 px-5 py-3.5 text-sm text-ambar-300 transition hover:bg-ambar-500/15"
        >
          <span>
            {pendientes === 1
              ? "1 correo del banco espera tu revisión"
              : `${pendientes} correos del banco esperan tu revisión`}
          </span>
          <span className="font-semibold">Revisar</span>
        </Link>
      )}

      <section className="panel mb-8 overflow-hidden">
        <div className="border-b border-white/8 px-5 py-3">
          <h2 className="text-sm font-medium text-niebla-500">
            Dinero disponible
          </h2>
        </div>
        <div className="divide-y divide-white/6">
          {totales.size === 0 && (
            <p className="px-5 py-6 text-sm text-niebla-500">
              No hay cuentas de dinero disponible activas.
            </p>
          )}
          {[...totales.entries()].map(([moneda, total]) => (
            <div
              key={moneda}
              className="flex items-baseline justify-between px-5 py-4"
            >
              <span className="text-sm text-niebla-500">{moneda}</span>
              <span
                className={`cifra font-display text-3xl font-semibold ${
                  !oculto && total < 0 ? "text-rosa-400" : "text-niebla-100"
                }`}
              >
                {saldo(total, moneda, oculto)}
              </span>
            </div>
          ))}
        </div>
      </section>

      {disponibles.length > 0 && (
        <section className="mb-8">
          <EncabezadoSeccion
            titulo="Cuentas"
            href="/cuentas"
            enlace="Ver todas"
          />
          <ul className="panel divide-y divide-white/6">
            {disponibles.map((s) => (
              <li
                key={s.cuenta_id}
                className="flex items-center justify-between gap-3 px-4 py-3.5"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-niebla-100">
                    {s.nombre}
                  </p>
                  <p className="text-xs text-niebla-500">
                    {ETIQUETA_TIPO_CUENTA[s.tipo]} · {s.moneda}
                  </p>
                </div>
                <span
                  className={`cifra shrink-0 font-semibold ${
                    !oculto && Number(s.saldo_actual) < 0
                      ? "text-rosa-400"
                      : "text-niebla-100"
                  }`}
                >
                  {saldo(Number(s.saldo_actual), s.moneda, oculto)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {tarjetas.length > 0 && (
        <section className="mb-8">
          <EncabezadoSeccion titulo="Tarjetas de crédito" />
          <div className="grid gap-3 sm:grid-cols-2">
            {tarjetas.map((t) => {
              const limite = Number(t.limite_credito);
              const disponible = Number(t.credito_disponible);
              const deuda = limite - disponible;
              const usado =
                limite > 0 ? Math.min(100, Math.max(0, (deuda / limite) * 100)) : 0;
              const cuenta = cuentaPorId.get(t.cuenta_id);

              return (
                <div
                  key={t.cuenta_id}
                  className="rounded-2xl border border-ambar-500/20 bg-gradient-to-br from-tinta-800 to-tinta-900 p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-medium text-niebla-100">{t.nombre}</p>
                    <span className="chip">{t.moneda}</span>
                  </div>

                  <p className="mt-4 text-xs text-niebla-500">Deuda actual</p>
                  <p className="cifra font-display text-2xl font-semibold text-niebla-100">
                    {saldo(deuda, t.moneda, oculto)}
                  </p>

                  <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/8">
                    <div
                      className={`h-full rounded-full ${
                        usado > 90 ? "bg-rosa-400" : "bg-ambar-500"
                      }`}
                      style={{ width: `${usado}%` }}
                    />
                  </div>

                  <div className="mt-2 flex justify-between text-xs">
                    <span
                      className={`cifra ${
                        !oculto && disponible < 0 ? "text-rosa-400" : "text-niebla-500"
                      }`}
                    >
                      {saldo(disponible, t.moneda, oculto)} disponible
                    </span>
                    <span className="cifra text-niebla-700">
                      de {money(limite, t.moneda)}
                    </span>
                  </div>

                  {(cuenta?.fecha_corte || cuenta?.fecha_pago) && (
                    <p className="mt-3 border-t border-white/8 pt-3 text-xs text-niebla-700">
                      {cuenta?.fecha_corte ? `Corte el ${cuenta.fecha_corte}` : ""}
                      {cuenta?.fecha_corte && cuenta?.fecha_pago ? " · " : ""}
                      {cuenta?.fecha_pago ? `Pago el ${cuenta.fecha_pago}` : ""}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section>
        <EncabezadoSeccion
          titulo="Últimos movimientos"
          href="/transacciones"
          enlace="Ver historial"
        />
        {movimientos.filas.length === 0 ? (
          <EstadoVacio
            titulo="Sin movimientos aún"
            detalle="Registra tu primer ingreso, gasto o transferencia para que los saldos empiecen a moverse."
            cta={{ href: "/transacciones/nueva", texto: "Registrar movimiento" }}
          />
        ) : (
          <ul className="panel divide-y divide-white/6">
            {movimientos.filas.map((t) => (
              <FilaTransaccion key={t.id} t={t} />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function Encabezado({ oculto }: { oculto: boolean }) {
  const hoy = new Intl.DateTimeFormat("es-PE", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());

  return (
    <header className="mb-7 flex items-end justify-between gap-4">
      <div>
        <p className="text-sm text-niebla-500 first-letter:uppercase">{hoy}</p>
        <h1 className="mt-1 text-3xl md:text-4xl">Resumen</h1>
      </div>
      <BotonSaldos oculto={oculto} />
    </header>
  );
}

function EncabezadoSeccion({
  titulo,
  href,
  enlace,
}: {
  titulo: string;
  href?: Route;
  enlace?: string;
}) {
  return (
    <div className="mb-3 flex items-baseline justify-between">
      <h2 className="text-xl">{titulo}</h2>
      {href && enlace && (
        <Link
          href={href}
          className="text-sm font-medium text-ambar-400 hover:text-ambar-300"
        >
          {enlace}
        </Link>
      )}
    </div>
  );
}

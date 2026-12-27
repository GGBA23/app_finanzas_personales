import Link from "next/link";
import type { Route } from "next";
import {
  contarPendientes,
  obtenerCreditos,
  obtenerCuentas,
  obtenerSaldos,
  obtenerTransacciones,
} from "@/lib/datos";
import { ZONA_HORARIA, money, saldo } from "@/lib/formato";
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

  // La moneda principal va en el bloque destacado; las demás en bloques chicos.
  const principal: Moneda | undefined = totales.has("PEN")
    ? "PEN"
    : [...totales.keys()][0];
  const otras = [...totales.entries()].filter(([m]) => m !== principal);
  const cuentasPrincipal = disponibles.filter((s) => s.moneda === principal).length;
  const chicos = otras.length + 1; // + el bloque de revisión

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

      <div className="grid grid-cols-2 gap-3 md:grid-flow-row-dense md:grid-cols-4">
        {/* Bloque destacado: dinero disponible en la moneda principal */}
        <section className="col-span-2 flex min-h-44 flex-col justify-between rounded-bloque bg-marino p-5 text-fondo md:row-span-2 md:p-6">
          <h2 className="text-sm font-medium text-fondo/60">
            Dinero disponible{principal ? ` · ${principal}` : ""}
          </h2>
          {principal ? (
            <div>
              <p
                className={`cifra text-4xl font-extrabold tracking-tight md:text-5xl ${
                  !oculto && (totales.get(principal) ?? 0) < 0
                    ? "text-gasto-claro"
                    : ""
                }`}
              >
                {saldo(totales.get(principal) ?? 0, principal, oculto)}
              </p>
              <p className="mt-2 text-sm text-fondo/60">
                {cuentasPrincipal === 1
                  ? "1 cuenta activa"
                  : `${cuentasPrincipal} cuentas activas`}
              </p>
            </div>
          ) : (
            <p className="text-sm text-fondo/60">
              No hay cuentas de dinero disponible activas.
            </p>
          )}
        </section>

        {otras.map(([moneda, total]) => (
          <section
            key={moneda}
            className="flex flex-col justify-between gap-3 rounded-bloque bg-arena p-4 text-arena-osc"
          >
            <h2 className="text-sm font-medium">
              {moneda === "USD" ? "Dólares" : moneda === "EUR" ? "Euros" : moneda}
            </h2>
            <p
              className={`cifra text-xl font-semibold md:text-2xl ${
                !oculto && total < 0 ? "text-gasto" : "text-marino"
              }`}
            >
              {saldo(total, moneda, oculto)}
            </p>
          </section>
        ))}

        <Link
          href="/revisar"
          className={`flex flex-col justify-between gap-3 rounded-bloque p-4 transition ${
            chicos % 2 === 1 ? "col-span-2 md:col-span-1" : ""
          } ${
            pendientes > 0
              ? "bg-coral text-coral-osc hover:brightness-105"
              : "bg-bloque text-suave hover:bg-bloque/70"
          }`}
        >
          <span className="text-sm font-medium">Por revisar</span>
          <span
            className={`text-xl font-semibold md:text-2xl ${
              pendientes > 0 ? "text-coral-osc" : "text-marino"
            }`}
          >
            {pendientes === 0
              ? "Todo al día"
              : pendientes === 1
                ? "1 correo"
                : `${pendientes} correos`}
          </span>
        </Link>

        {tarjetas.map((t) => {
          const limite = Number(t.limite_credito);
          const disponible = Number(t.credito_disponible);
          const deuda = limite - disponible;
          // Deuda en la otra moneda (consumos en dólares): se muestra aparte, sin convertir.
          const otra = Number(t.deuda_secundaria ?? 0);
          const usado =
            limite > 0 ? Math.min(100, Math.max(0, (deuda / limite) * 100)) : 0;
          const cuenta = cuentaPorId.get(t.cuenta_id);

          return (
            <section key={t.cuenta_id} className="panel col-span-2 p-5">
              <div className="flex items-start justify-between gap-3">
                <h2 className="truncate text-base">{t.nombre}</h2>
                <span className="cifra shrink-0 text-sm text-suave">
                  {oculto ? "••" : `${Math.round(usado)}%`} usado
                </span>
              </div>

              <p className="mt-3 text-xs text-suave">Deuda actual</p>
              <p className="cifra text-2xl font-bold text-marino">
                {saldo(deuda, t.moneda, oculto)}
                {otra !== 0 && t.moneda_secundaria && (
                  <span className="text-lg text-suave">
                    {" · "}
                    {saldo(otra, t.moneda_secundaria, oculto)}
                  </span>
                )}
              </p>

              <div className="mt-3 h-2 overflow-hidden rounded-full bg-fondo">
                <div
                  className={`h-full rounded-full ${
                    usado > 90 ? "bg-gasto" : "bg-turquesa"
                  }`}
                  style={{ width: `${oculto ? 0 : usado}%` }}
                />
              </div>

              <div className="mt-2 flex justify-between gap-3 text-xs">
                <span
                  className={`cifra ${
                    !oculto && disponible < 0 ? "text-gasto" : "text-suave"
                  }`}
                >
                  {saldo(disponible, t.moneda, oculto)} disponible
                  {otra > 0 && t.moneda_secundaria && (
                    <span className="text-tenue">
                      {" "}
                      menos la deuda en {t.moneda_secundaria === "USD" ? "dólares" : "soles"}
                    </span>
                  )}
                </span>
                <span className="cifra text-tenue">
                  de {money(limite, t.moneda)}
                </span>
              </div>

              {(cuenta?.fecha_corte || cuenta?.fecha_pago) && (
                <p className="mt-3 border-t border-fondo pt-3 text-xs text-tenue">
                  {cuenta?.fecha_corte ? `Corte el ${cuenta.fecha_corte}` : ""}
                  {cuenta?.fecha_corte && cuenta?.fecha_pago ? " · " : ""}
                  {cuenta?.fecha_pago ? `Pago el ${cuenta.fecha_pago}` : ""}
                </p>
              )}
            </section>
          );
        })}

        {disponibles.length > 0 && (
          <section className="panel col-span-2 overflow-hidden">
            <EncabezadoBloque titulo="Cuentas" href="/cuentas" enlace="Ver todas" />
            <ul className="divide-y divide-fondo">
              {disponibles.map((s) => (
                <li
                  key={s.cuenta_id}
                  className="flex items-center justify-between gap-3 px-5 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-marino">{s.nombre}</p>
                    <p className="text-xs text-suave">
                      {ETIQUETA_TIPO_CUENTA[s.tipo]} · {s.moneda}
                    </p>
                  </div>
                  <span
                    className={`cifra shrink-0 font-semibold ${
                      !oculto && Number(s.saldo_actual) < 0
                        ? "text-gasto"
                        : "text-marino"
                    }`}
                  >
                    {saldo(Number(s.saldo_actual), s.moneda, oculto)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="col-span-2 md:col-span-4">
          {movimientos.filas.length === 0 ? (
            <EstadoVacio
              titulo="Sin movimientos aún"
              detalle="Registra tu primer ingreso, gasto o transferencia para que los saldos empiecen a moverse."
              cta={{ href: "/transacciones/nueva", texto: "Registrar movimiento" }}
            />
          ) : (
            <div className="panel overflow-hidden">
              <EncabezadoBloque
                titulo="Últimos movimientos"
                href="/transacciones"
                enlace="Ver historial"
              />
              <ul className="divide-y divide-fondo">
                {movimientos.filas.map((t) => (
                  <FilaTransaccion key={t.id} t={t} />
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </>
  );
}

function Encabezado({ oculto }: { oculto: boolean }) {
  const hoy = new Intl.DateTimeFormat("es-PE", {
    timeZone: ZONA_HORARIA,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());

  return (
    <header className="mb-5 flex items-end justify-between gap-4">
      <div>
        <p className="text-sm text-suave first-letter:uppercase">{hoy}</p>
        <h1 className="mt-0.5 text-3xl md:text-4xl">Resumen</h1>
      </div>
      <BotonSaldos oculto={oculto} />
    </header>
  );
}

function EncabezadoBloque({
  titulo,
  href,
  enlace,
}: {
  titulo: string;
  href: Route;
  enlace: string;
}) {
  return (
    <div className="flex items-baseline justify-between px-5 pt-4 pb-1">
      <h2 className="text-sm font-semibold text-suave">{titulo}</h2>
      <Link
        href={href}
        className="text-sm font-medium text-turquesa-osc hover:underline"
      >
        {enlace}
      </Link>
    </div>
  );
}

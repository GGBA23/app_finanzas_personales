import Link from "next/link";
import type { TransaccionConRelaciones } from "@/lib/datos";
import { money, saldo } from "@/lib/formato";
import {
  MESES_PROMEDIO,
  acumuladoPorDia,
  ahorroDelMes,
  cuotasDeCompra,
  diasDelMes,
  gastoPorCategoria,
  gastosConCuotas,
  mesesCerrados,
  mesesCubiertos,
  movimientosParaNeto,
  netoPorMes,
  sinPasadosACuotas,
  sumarMeses,
  type Movimiento,
} from "@/lib/metricas";
import {
  EN_MONEDA,
  ETIQUETA_TIPO_CUENTA,
  redDeTarjeta,
  type Categoria,
  type CompraCuotas,
  type CreditoDisponible,
  type Cuenta,
  type Identificador,
  type Moneda,
  type SaldoCuenta,
} from "@/lib/tipos";
import { BloqueTarjeta } from "@/components/bloque-tarjeta";
import {
  Bloque,
  Cifra,
  Detalle,
  EncabezadoBloque,
  Fila,
  Pregunta,
  Titulo,
} from "@/components/bloques";
import { EnlaceVer } from "@/components/enlace-ver";
import { EstadoVacio } from "@/components/estado-vacio";
import { FilaCompacta } from "@/components/fila-transaccion";
import { RitmoGasto } from "@/components/ritmo-gasto";

/** Meses que muestra la tendencia del neto; también cuánto historial se lee. */
export const MESES_TENDENCIA = 6;

/** Cuentas que se listan bajo el total; el resto se ve en Cuentas. */
const CUENTAS_VISIBLES = 5;

/** Columnas de Últimos movimientos (de 12) según las tarjetas que haya en su fila: 0, 1 o 2. */
const REJILLA = "@5xl:grid @5xl:grid-flow-col @5xl:divide-y-0 @5xl:*:border-t @5xl:*:border-fondo";
const MOVIMIENTOS_12 = [
  { bloque: "@5xl:col-span-12", lista: `${REJILLA} @5xl:grid-cols-3 @5xl:grid-rows-2` },
  { bloque: "@5xl:col-span-8", lista: `${REJILLA} @5xl:grid-cols-2 @5xl:grid-rows-3` },
  { bloque: "@5xl:col-span-4", lista: "" },
];

const nombreMes = (mes: string, forma: "long" | "short" = "long") =>
  new Intl.DateTimeFormat("es-PE", { timeZone: "UTC", month: forma })
    .format(new Date(`${mes}-15T12:00:00Z`))
    .replace(".", "")
    .toLowerCase(); // suelto, "Diciembre" sale con mayúscula

type Props = {
  /** Día de hoy en Lima, "2026-12-28". */
  hoy: string;
  oculto: boolean;
  cuentas: Cuenta[];
  saldos: SaldoCuenta[];
  creditos: CreditoDisponible[];
  identificadores: Identificador[];
  categorias: Categoria[];
  movimientos: Movimiento[];
  compras: CompraCuotas[];
  primerDia: string | null;
  ultimos: TransaccionConRelaciones[];
  pendientes: number;
};

export function VistaResumen({
  hoy,
  oculto,
  cuentas,
  saldos,
  creditos,
  identificadores,
  categorias,
  movimientos,
  compras,
  primerDia,
  ultimos,
  pendientes,
}: Props) {
  const mes = hoy.slice(0, 7);
  const mesPasado = sumarMeses(mes, -1);
  const cuentaPorId = new Map(cuentas.map((c) => [c.id, c]));
  const activas = new Map(cuentas.filter((c) => c.activa).map((c) => [c.id, c]));

  const disponibles = saldos
    .filter((s) => activas.has(s.cuenta_id))
    .sort((a, b) => Number(b.saldo_actual) - Number(a.saldo_actual));
  const tarjetas = creditos.filter((c) => activas.has(c.cuenta_id));

  // Regla 5: nunca se consolidan monedas distintas; un total por moneda.
  const totales = new Map<Moneda, number>();
  for (const s of disponibles) {
    totales.set(s.moneda, (totales.get(s.moneda) ?? 0) + Number(s.saldo_actual));
  }
  const netos = new Map(totales);
  for (const t of tarjetas) {
    const deuda = Number(t.limite_credito) - Number(t.credito_disponible);
    netos.set(t.moneda, (netos.get(t.moneda) ?? 0) - deuda);
    if (t.moneda_secundaria && Number(t.deuda_secundaria)) {
      netos.set(
        t.moneda_secundaria,
        (netos.get(t.moneda_secundaria) ?? 0) - Number(t.deuda_secundaria),
      );
    }
  }

  // Las métricas van en la moneda principal; las demás se mencionan aparte.
  const principal: Moneda = totales.has("PEN") ? "PEN" : ([...totales.keys()][0] ?? "PEN");
  const disponible = totales.get(principal) ?? 0;
  const otrosDisponibles = [...totales].filter(([m]) => m !== principal);
  const otrosNetos = [...netos].filter(([m]) => m !== principal);

  // Una compra en cuotas pesa en el gasto una cuota por mes, no completa.
  const cuotas = compras.flatMap((c) => {
    const cuenta = cuentaPorId.get(c.cuenta_id);
    return cuenta
      ? cuotasDeCompra(c, { ...cuenta, red: redDeTarjeta(identificadores, cuenta.id) })
      : [];
  });
  const gastos = gastosConCuotas(movimientos, cuotas, hoy);
  const cuotasDelMes = cuotas
    .filter((c) => c.compra.moneda === principal && c.cierre <= hoy && c.cierre.startsWith(mes))
    .reduce((s, c) => s + c.monto, 0);

  const cerrados = mesesCerrados(gastos, principal, hoy, primerDia);
  const ahorro = ahorroDelMes(gastos, principal, hoy, cerrados);
  // El nivel mide meses cerrados y el monto, el mes en curso: la etiqueta lo aclara
  const nivelAhorro = ahorro.nivel && {
    ...ahorro.nivel,
    etiqueta: `${Math.round((ahorro.tasaCerrada ?? 0) * 100)}% en ${MESES_PROMEDIO} meses`,
  };
  const cobertura = mesesCubiertos(disponible, cerrados);
  const tendencia = netoPorMes(
    netos.get(principal) ?? 0,
    movimientosParaNeto(movimientos, compras),
    activas,
    principal,
    hoy,
    primerDia,
    MESES_TENDENCIA,
  );

  const gastoOtras = [...new Set(gastos.map((t) => t.moneda))]
    .filter((m) => m !== principal)
    .map((m) => [m, acumuladoPorDia(gastos, m, mes).at(-1) ?? 0] as const)
    .filter(([, total]) => total > 0);
  const porCategoria = gastoPorCategoria(
    gastos,
    principal,
    mes,
    new Map(categorias.map((c) => [c.id, c.nombre])),
  );
  const mesPasadoCompleto = cerrados.some((m) => m.mes === mesPasado);

  // La primera tarjeta va arriba, junto al dinero disponible; si hay más, abren
  // otra fila y Últimos movimientos ocupa las columnas que queden libres.
  const [primera, ...resto] = tarjetas;
  const movimientos12 = MOVIMIENTOS_12[resto.length % 3];
  const tarjeta = (t: CreditoDisponible, className: string) => (
    <BloqueTarjeta
      key={t.cuenta_id}
      className={className}
      tarjeta={t}
      cuenta={cuentaPorId.get(t.cuenta_id)!}
      red={redDeTarjeta(identificadores, t.cuenta_id)}
      movimientos={sinPasadosACuotas(movimientos, cuotas)}
      cuotas={cuotas}
      hoy={hoy}
      oculto={oculto}
    />
  );

  return (
    <>
      {pendientes > 0 && (
        <Link
          href="/revisar"
          className="mb-3 flex items-center justify-between gap-3 rounded-bloque bg-coral px-5 py-3 font-medium text-coral-osc transition hover:brightness-105 @5xl:mb-4"
        >
          <span>
            {pendientes === 1 ? "1 correo por revisar" : `${pendientes} correos por revisar`}
          </span>
          <span className="text-sm">Revisar</span>
        </Link>
      )}

      {/*
       * Por importancia: cuánto tengo y cuánto debo pagar; cómo va el mes y por
       * qué; qué tan protegido estoy; y al final el detalle para consultar.
       */}
      <div className="animate-entrar grid grid-cols-2 gap-3 @2xl:grid-cols-4 @5xl:grid-cols-12 @5xl:gap-4">
        <section
          className={`relative col-span-2 flex min-h-44 flex-col rounded-bloque bg-marino p-5 text-fondo @2xl:col-span-4 @5xl:row-span-2 @5xl:row-start-1 @5xl:p-6 ${
            primera ? "@5xl:col-span-5" : "@5xl:col-span-9"
          }`}
        >
          <Titulo texto="Dinero disponible" claro>
            <Pregunta texto="¿Cuánto tengo hoy?">
              Débito, ahorro y efectivo. No incluye tu línea de crédito.
            </Pregunta>
          </Titulo>
          <div className="mt-6 flex flex-1 flex-col justify-between gap-6 @2xl:flex-row @2xl:items-end @5xl:flex-col @5xl:items-stretch">
            <div className="@container min-w-0 flex-1 @5xl:flex-none">
              {/* El tamaño sigue al ancho del bloque: un monto largo no se corta */}
              <p
                className={`saldo cifra text-[clamp(1.75rem,14cqi,3.75rem)] leading-tight font-extrabold tracking-tight ${
                  !oculto && disponible < 0 ? "text-gasto-claro" : ""
                }`}
              >
                {saldo(disponible, principal, oculto)}
              </p>
              {otrosDisponibles.length > 0 && (
                <p className="saldo cifra mt-1 text-lg text-fondo/70">
                  y{" "}
                  {otrosDisponibles
                    .map(([m, total]) => `${saldo(total, m, oculto)} ${EN_MONEDA[m]}`)
                    .join(" · ")}
                </p>
              )}
            </div>
            {disponibles.length > 0 && (
              <div className="min-w-0 flex-1 @5xl:flex-none">
                <ul className="divide-y divide-fondo/10 border-t border-fondo/10">
                  {disponibles.slice(0, CUENTAS_VISIBLES).map((s) => (
                    <li
                      key={s.cuenta_id}
                      className="flex items-baseline justify-between gap-3 py-2.5 text-sm"
                    >
                      <span className="min-w-0 truncate">
                        {s.nombre}
                        {/* El tipo solo si el nombre no lo dice ya: "BCP Soles - débito" */}
                        {!s.nombre
                          .toLowerCase()
                          .includes(ETIQUETA_TIPO_CUENTA[s.tipo].toLowerCase()) && (
                          <span className="text-fondo/60"> · {ETIQUETA_TIPO_CUENTA[s.tipo]}</span>
                        )}
                      </span>
                      <span
                        className={`saldo cifra shrink-0 font-semibold ${
                          !oculto && Number(s.saldo_actual) < 0 ? "text-gasto-claro" : ""
                        }`}
                      >
                        {saldo(Number(s.saldo_actual), s.moneda, oculto)}
                      </span>
                    </li>
                  ))}
                </ul>
                <EnlaceVer href="/cuentas" claro className="mt-2">
                  {disponibles.length > CUENTAS_VISIBLES
                    ? `Ver las ${disponibles.length} cuentas`
                    : "Ver cuentas"}
                </EnlaceVer>
              </div>
            )}
          </div>
        </section>

        {primera && tarjeta(primera, "@5xl:col-span-4 @5xl:row-span-2 @5xl:row-start-1")}

        <Bloque className="@5xl:col-span-3 @5xl:col-start-10 @5xl:row-start-1">
          <Titulo texto="Ahorro del mes" nivel={oculto ? null : nivelAhorro}>
            <Pregunta texto="¿Gasto menos de lo que gano?">
              Ingresos menos gastos del mes. Meta: guardar 10% o más.{" "}
              {nivelAhorro
                ? `La etiqueta es lo que guardaste en tus últimos ${MESES_PROMEDIO} meses completos.`
                : `El nivel aparecerá cuando tengas ${MESES_PROMEDIO} meses completos.`}
            </Pregunta>
          </Titulo>
          <Cifra negativa={!oculto && ahorro.monto < 0}>
            {saldo(ahorro.monto, principal, oculto)}
          </Cifra>
          {!oculto && (
            <dl className="mt-3 divide-y divide-fondo border-t border-fondo text-sm">
              <Fila nombre="Ingresos" valor={money(ahorro.ingresos, principal)} />
              <Fila nombre="Gastos" valor={money(ahorro.gastos, principal)} />
              {/* En negativo el porcentaje no dice nada que el monto no diga ya */}
              {ahorro.tasa !== null && ahorro.tasa > 0 && (
                <Fila nombre="Guardaste" valor={`${Math.round(ahorro.tasa * 100)}%`} />
              )}
            </dl>
          )}
        </Bloque>

        <Bloque className="@5xl:col-span-5">
          <Titulo texto="Ritmo de gasto">
            <Pregunta texto="¿Voy más rápido que el mes pasado?">
              Lo que llevas gastado, comparado al mismo día.
            </Pregunta>
          </Titulo>
          <div className="saldo mt-3 flex flex-1 flex-col">
            {oculto ? (
              <p className="text-sm text-suave">Montos ocultos.</p>
            ) : (
              <RitmoGasto
                actual={acumuladoPorDia(gastos, principal, mes, Number(hoy.slice(8)))}
                anterior={mesPasadoCompleto ? acumuladoPorDia(gastos, principal, mesPasado) : []}
                mesActual={nombreMes(mes)}
                mesAnterior={nombreMes(mesPasado)}
                dias={Math.max(diasDelMes(mes), mesPasadoCompleto ? diasDelMes(mesPasado) : 0)}
                moneda={principal}
              />
            )}
          </div>
        </Bloque>

        <Bloque className="@5xl:col-span-4">
          <Titulo texto="En qué se fue">
            <Pregunta texto="¿En qué gasto más?">Tus gastos del mes por categoría.</Pregunta>
          </Titulo>
          {porCategoria.length === 0 ? (
            <p className="mt-3 text-sm text-suave">
              Sin gastos {EN_MONEDA[principal]} en {nombreMes(mes)}.
            </p>
          ) : (
            <ul className="mt-3 space-y-3">
              {porCategoria.map((c) => (
                <li key={c.nombre}>
                  <div className="flex justify-between gap-3 text-sm">
                    <span className="truncate text-marino">{c.nombre}</span>
                    <span className="saldo cifra shrink-0 text-suave">
                      {saldo(c.monto, principal, oculto)}
                    </span>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-fondo" aria-hidden>
                    <div
                      className="h-full rounded-full bg-turquesa transition-[width] duration-500 ease-out"
                      style={{ width: `${oculto ? 0 : (c.monto / porCategoria[0].monto) * 100}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
          {cuotasDelMes > 0 && (
            <Detalle>
              <p className="saldo">Incluye {saldo(cuotasDelMes, principal, oculto)} en cuotas</p>
            </Detalle>
          )}
          {gastoOtras.length > 0 && (
            <Detalle>
              <p className="saldo">
                +{" "}
                {gastoOtras
                  .map(([m, total]) => `${saldo(total, m, oculto)} ${EN_MONEDA[m]}`)
                  .join(" · ")}
              </p>
            </Detalle>
          )}
        </Bloque>

        <Bloque className="@5xl:col-span-3 @5xl:col-start-10 @5xl:row-start-2">
          <Titulo texto="Meses cubiertos" nivel={oculto ? null : (cobertura?.nivel ?? null)}>
            <Pregunta texto="¿Cuánto aguanto sin ingresos?">
              Tu dinero disponible entre tu gasto mensual promedio. Meta: 3 a 6 meses.{" "}
              {cerrados.length === 0
                ? "Necesita al menos un mes completo de gastos."
                : cerrados.length < MESES_PROMEDIO
                  ? `Es preliminar hasta tener ${MESES_PROMEDIO} meses completos.`
                  : `El promedio es de tus últimos ${MESES_PROMEDIO} meses completos.`}
            </Pregunta>
          </Titulo>
          {cobertura ? (
            <>
              <Cifra>
                {oculto ? "••" : cobertura.meses.toFixed(1)} <span className="text-lg">meses</span>
              </Cifra>
              <div className="relative mt-4 h-2 rounded-full bg-fondo" aria-hidden>
                <div
                  className="h-full rounded-full bg-turquesa transition-[width] duration-500 ease-out"
                  style={{ width: `${oculto ? 0 : Math.min(100, (cobertura.meses / 6) * 100)}%` }}
                />
                <span className="absolute -inset-y-1 left-1/2 w-0.5 bg-suave" />
              </div>
              <div className="mt-1.5 grid grid-cols-3 text-xs text-tenue" aria-hidden>
                <span>0</span>
                <span className="text-center">meta: 3</span>
                <span className="text-right">6</span>
              </div>
              <Detalle>
                <p className="saldo">
                  Gastas {saldo(cobertura.gastoPromedio, principal, oculto)} al mes
                  {cerrados.length < MESES_PROMEDIO && " · preliminar"}
                </p>
              </Detalle>
            </>
          ) : (
            <p className="mt-3 text-lg font-semibold text-marino">
              {primerDia
                ? `Lo verás el 1 de ${nombreMes(primerCalculo(primerDia, mes))}`
                : "Aún sin datos"}
            </p>
          )}
        </Bloque>

        <Bloque className={`@5xl:col-span-3 ${tarjetas.length === 0 ? "@2xl:col-span-4" : ""}`}>
          <Titulo texto="Neto en tus cuentas">
            <Pregunta texto="¿Cuánto me queda si pago mis tarjetas?">
              Lo que tienes menos lo que debes. Lo ideal: que suba cada mes.
            </Pregunta>
          </Titulo>
          <Cifra negativa={!oculto && (netos.get(principal) ?? 0) < 0}>
            {saldo(netos.get(principal) ?? 0, principal, oculto)}
          </Cifra>
          <Detalle>
            {otrosNetos.map(([m, total]) => (
              <p key={m} className="saldo">
                {saldo(total, m, oculto)} {EN_MONEDA[m]}
              </p>
            ))}
          </Detalle>
          {!oculto && tendencia.length > 1 && (
            <div className="saldo flex flex-1 flex-col">
              <Tendencia puntos={tendencia} moneda={principal} />
            </div>
          )}
        </Bloque>

        {resto.map((t, i) =>
          tarjeta(
            t,
            `@5xl:col-span-4 ${i === resto.length - 1 && resto.length % 2 === 1 ? "@2xl:col-span-4" : ""}`,
          ),
        )}

        <section className={`col-span-2 @2xl:col-span-4 ${movimientos12.bloque}`}>
          {ultimos.length === 0 ? (
            <EstadoVacio
              titulo="Sin movimientos aún"
              detalle="Registra tu primer ingreso, gasto o transferencia para que los saldos empiecen a moverse."
              cta={{ href: "/transacciones/nueva", texto: "Registrar movimiento" }}
            />
          ) : (
            <div className="panel h-full overflow-hidden">
              <EncabezadoBloque
                titulo="Últimos movimientos"
                href="/transacciones"
                enlace="Ver historial"
              />
              {/* Con espacio, varias columnas que se leen de arriba abajo */}
              <ul className={`divide-y divide-fondo ${movimientos12.lista}`}>
                {ultimos.map((t) => (
                  <FilaCompacta key={t.id} t={t} />
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </>
  );
}

/** Mes desde cuyo día 1 habrá un mes completo de registros. */
function primerCalculo(primerDia: string, mes: string) {
  const desdeInicio = sumarMeses(primerDia.slice(0, 7), Number(primerDia.slice(8)) <= 3 ? 1 : 2);
  const siguiente = sumarMeses(mes, 1);
  return desdeInicio > siguiente ? desdeInicio : siguiente;
}

/** Línea de tendencia sin ejes: importa si sube o baja. */
function Tendencia({
  puntos,
  moneda,
}: {
  puntos: { mes: string; monto: number }[];
  moneda: Moneda;
}) {
  const montos = puntos.map((p) => p.monto);
  const min = Math.min(...montos);
  const rango = Math.max(...montos) - min || 1;
  const x = (i: number) => (i / (puntos.length - 1)) * 100;
  const y = (v: number) => 92 - ((v - min) / rango) * 84;
  const ultimo = puntos.length - 1;

  return (
    <div className="mt-3 flex flex-1 flex-col px-1">
      <div
        role="img"
        aria-label={`Neto al cierre de cada mes: ${puntos
          .map((p) => `${nombreMes(p.mes)} ${money(p.monto, moneda)}`)
          .join(", ")}`}
        className="relative min-h-14 flex-1"
      >
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          fill="none"
          aria-hidden
          className="absolute inset-0 h-full w-full overflow-visible"
        >
          <path
            d={montos.map((v, i) => `${i ? "L" : "M"}${x(i)} ${y(v).toFixed(2)}`).join("")}
            className="stroke-turquesa-osc"
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {puntos.map((p, i) => (
          <span
            key={p.mes}
            title={`${nombreMes(p.mes)}: ${money(p.monto, moneda)}`}
            className="absolute grid h-6 w-6 -translate-1/2 place-items-center"
            style={{ left: `${x(i)}%`, top: `${y(p.monto)}%` }}
          >
            <span
              className={`rounded-full bg-turquesa-osc ring-2 ring-bloque ${
                i === ultimo ? "h-2.5 w-2.5" : "h-1.5 w-1.5"
              }`}
            />
          </span>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-xs text-tenue" aria-hidden>
        <span>{nombreMes(puntos[0].mes, "short")}</span>
        <span>{nombreMes(puntos[ultimo].mes, "short")}</span>
      </div>
    </div>
  );
}

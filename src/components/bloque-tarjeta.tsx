import { fechaDia, money, saldo } from "@/lib/formato";
import {
  ciclosDeTarjeta,
  diasEntre,
  nivelUso,
  repartirDeuda,
  type Cuota,
  type Movimiento,
} from "@/lib/metricas";
import { EN_MONEDA, type CreditoDisponible, type Cuenta, type Moneda } from "@/lib/tipos";
import { Bloque, Detalle, Fila, Pregunta, Titulo } from "./bloques";

const diaYMes = (dia: string) => fechaDia(dia, { day: "numeric", month: "long" });
const diaCorto = (dia: string) =>
  fechaDia(dia, { day: "numeric", month: "short" }).replace(".", "");

/**
 * Lo que toca pagar de una tarjeta de crédito, y cuándo. Con `conDibujo` la
 * tarjeta dibujada va al lado y ya muestra el nombre, lo libre y el uso.
 */
export function BloqueTarjeta({
  className,
  tarjeta,
  cuenta,
  red,
  movimientos,
  cuotas,
  hoy,
  oculto,
  conDibujo = false,
}: {
  className: string;
  tarjeta: CreditoDisponible;
  cuenta: Cuenta;
  red?: string | null;
  movimientos: Movimiento[];
  cuotas: Cuota[];
  hoy: string;
  oculto: boolean;
  conDibujo?: boolean;
}) {
  const limite = Number(tarjeta.limite_credito);
  const libre = Number(tarjeta.credito_disponible);
  const deuda = limite - libre;
  const usado = limite > 0 ? Math.min(100, Math.max(0, (deuda / limite) * 100)) : 0;

  // Deuda por moneda, sin convertir: la de los consumos en dólares va aparte.
  const deudas: [Moneda, number][] = [[tarjeta.moneda, deuda]];
  if (tarjeta.moneda_secundaria && Number(tarjeta.deuda_secundaria)) {
    deudas.push([tarjeta.moneda_secundaria, Number(tarjeta.deuda_secundaria)]);
  }

  const ciclos = ciclosDeTarjeta({ ...cuenta, red }, hoy);
  const partes = ciclos
    ? deudas.map(([m, d]) => ({
        moneda: m,
        ...repartirDeuda(d, movimientos, cuenta, m, ciclos, cuotas),
      }))
    : [];
  const montos = (clave: "porPagar" | "nuevo" | "futuras") =>
    partes
      // La otra moneda solo si hay algo que mostrar
      .filter((p, i) => i === 0 || p[clave] !== 0)
      .map((p) => saldo(p[clave], p.moneda, oculto));
  const texto = (clave: "porPagar" | "nuevo" | "futuras") => montos(clave).join(" · ");
  const hayFuturas = partes.some((p) => p.futuras > 0);
  const anteriores = [
    [cuenta.moneda, Number(cuenta.deuda_anterior ?? 0)] as const,
    [tarjeta.moneda_secundaria, Number(cuenta.deuda_anterior_secundaria ?? 0)] as const,
  ].flatMap(([m, d]) => (m && d > 0 ? [saldo(d, m, oculto)] : []));
  const titulo = ciclos ? "Por pagar" : "Deuda actual";
  const debePagar = partes.some((p) => p.porPagar > 0);

  return (
    <Bloque className={className}>
      <Titulo
        texto={conDibujo ? titulo : tarjeta.nombre}
        nivel={oculto || conDibujo ? null : nivelUso(usado)}
      >
        <Pregunta texto="¿Cuánto pago y cuándo?">
          Lo consumido hasta el último cierre. Es un estimado: confírmalo con tu estado de cuenta.
          Meta: usar menos de 30% de tu línea.
          {deudas.length > 1 && ` Lo libre no descuenta tu deuda ${EN_MONEDA[deudas[1][0]]}.`}
        </Pregunta>
      </Titulo>

      {ciclos ? (
        <>
          {!conDibujo && <p className="mt-3 text-xs text-suave">{titulo}</p>}
          <MontoTarjeta montos={montos("porPagar")} />
          <Detalle>
            <p>
              {oculto || debePagar
                ? textoPago(ciclos.cerrado, hoy)
                : "Nada pendiente del último cierre."}
            </p>
          </Detalle>
          {/* Las filas se reparten el alto que sobre en el bloque */}
          <dl
            className={`flex flex-1 flex-col divide-y divide-fondo border-t border-fondo text-sm ${
              conDibujo ? "mt-2 *:py-1.5" : "mt-3"
            }`}
          >
            <Fila
              nombre={`Ciclo nuevo, desde el ${diaCorto(ciclos.abierto.inicio)}`}
              valor={texto("nuevo")}
            />
            {hayFuturas && <Fila nombre="Cuotas de meses siguientes" valor={texto("futuras")} />}
            <Fila
              nombre="Próximo cierre"
              esFecha
              valor={`${ciclos.abierto.exacto ? "" : "aprox. "}${diaCorto(ciclos.abierto.cierre)}`}
            />
            <Fila
              nombre="Deuda total"
              valor={deudas.map(([m, d]) => saldo(d, m, oculto)).join(" · ")}
            />
            {conDibujo && anteriores.length > 0 && (
              <Fila nombre="Incluye saldo anterior" valor={anteriores.join(" · ")} />
            )}
          </dl>
        </>
      ) : (
        <>
          {!conDibujo && <p className="mt-3 text-xs text-suave">{titulo}</p>}
          <MontoTarjeta montos={deudas.map(([m, d]) => saldo(d, m, oculto))} />
          <Detalle>
            <p>Agrega el día de corte en la cuenta para ver cuánto te toca pagar.</p>
          </Detalle>
        </>
      )}

      {!conDibujo && (
        <>
          <div className="mt-auto pt-3" aria-hidden>
            <div className="h-2 overflow-hidden rounded-full bg-fondo">
              <div
                className={`h-full rounded-full transition-[width] duration-500 ease-out ${usado > 90 ? "bg-gasto" : "bg-turquesa"}`}
                style={{ width: `${oculto ? 0 : usado}%` }}
              />
            </div>
          </div>
          <p className="saldo cifra mt-2 text-xs text-suave">
            {saldo(libre, tarjeta.moneda, oculto)} libres de {money(limite, tarjeta.moneda)}
          </p>
        </>
      )}
    </Bloque>
  );
}

/** La moneda de la tarjeta en grande; la otra, si hay deuda, más chica al lado. */
function MontoTarjeta({ montos: [principal, ...otros] }: { montos: string[] }) {
  return (
    <p className="saldo cifra text-4xl font-bold text-marino">
      {principal}
      {otros.length > 0 && <span className="text-xl text-suave"> · {otros.join(" · ")}</span>}
    </p>
  );
}

function textoPago(ciclo: { cierre: string; pago: string | null; exacto: boolean }, hoy: string) {
  const { pago, exacto } = ciclo;
  if (!pago) return `Consumos hasta el ${diaYMes(ciclo.cierre)}`;
  const faltan = diasEntre(hoy, pago);
  if (faltan < 0) {
    return `Venció el ${diaYMes(pago)}. Si ya lo pagaste, registra la transferencia a la tarjeta.`;
  }
  const cuando = faltan === 0 ? "hoy" : faltan === 1 ? "mañana" : `en ${faltan} días`;
  return exacto
    ? `Vence el ${fechaDia(pago, { weekday: "long" })} ${diaYMes(pago)}, ${cuando}`
    : `Vence alrededor del ${diaYMes(pago)}; confirma la fecha con tu banco`;
}

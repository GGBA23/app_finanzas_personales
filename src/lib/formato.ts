import type { Moneda } from "./tipos";

const SIMBOLO: Record<Moneda, string> = {
  PEN: "S/",
  USD: "$",
  EUR: "€",
};

export function simbolo(moneda: Moneda) {
  return SIMBOLO[moneda] ?? moneda;
}

/** 1234.5 -> "S/ 1,234.50". Sin conversión entre monedas (regla 5). */
export function money(monto: number, moneda: Moneda) {
  const n = new Intl.NumberFormat("es-PE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(monto));
  return `${monto < 0 ? "-" : ""}${simbolo(moneda)} ${n}`;
}

/**
 * Las fechas se muestran y se escriben en hora de Lima (UTC-5, sin horario de
 * verano). El servidor de Vercel corre en UTC: sin zona fija, un movimiento de
 * las 7 p. m. salía con el día siguiente.
 */
export const ZONA_HORARIA = "America/Lima";
const DESFASE_LIMA = "-05:00";

/** "2026-12-20T19:00" (lo que escribe el usuario, hora de Lima) → instante exacto. */
export function instanteLima(fechaLocal: string): Date {
  const conSegundos = /T\d{2}:\d{2}$/.test(fechaLocal) ? `${fechaLocal}:00` : fechaLocal;
  return new Date(`${conSegundos}${DESFASE_LIMA}`);
}

/** "2026-12-20" → inicio o fin de ese día en Lima. */
export function limiteDelDia(dia: string, extremo: "inicio" | "fin"): Date {
  return instanteLima(`${dia}T${extremo === "inicio" ? "00:00:00" : "23:59:59.999"}`);
}

export function fechaCorta(iso: string) {
  return new Intl.DateTimeFormat("es-PE", {
    timeZone: ZONA_HORARIA,
    day: "2-digit",
    month: "short",
  }).format(new Date(iso));
}

/** Un día sin hora ("2027-01-20"), con el formato pedido. */
export function fechaDia(dia: string, opciones: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("es-PE", { timeZone: "UTC", ...opciones }).format(
    new Date(`${dia}T12:00:00Z`),
  );
}

export function fechaLarga(iso: string) {
  return new Intl.DateTimeFormat("es-PE", {
    timeZone: ZONA_HORARIA,
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

/** Valor para <input type="datetime-local"> en hora de Lima. */
export function paraInputDateTime(d: Date = new Date()) {
  const partes = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: ZONA_HORARIA,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(d)
      .map((p) => [p.type, p.value]),
  );
  return `${partes.year}-${partes.month}-${partes.day}T${partes.hour}:${partes.minute}`;
}

export function diaDelMes(dia: number | null) {
  if (!dia) return null;
  return `día ${dia}`;
}

/** "1 USD = 3.4910 PEN": siempre con la moneda más fuerte a la izquierda. */
export function tipoCambioLegible(tc: number, origen: string, destino: string) {
  return tc >= 1
    ? `1 ${origen} = ${tc.toFixed(4)} ${destino}`
    : `1 ${destino} = ${(1 / tc).toFixed(4)} ${origen}`;
}

/** Un saldo, o "S/ ••••" si el usuario eligió ocultarlos. */
export function saldo(monto: number, moneda: Moneda, oculto: boolean) {
  return oculto ? `${simbolo(moneda)} ••••` : money(monto, moneda);
}

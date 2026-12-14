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

export function fechaCorta(iso: string) {
  return new Intl.DateTimeFormat("es-PE", {
    day: "2-digit",
    month: "short",
  }).format(new Date(iso));
}

export function fechaLarga(iso: string) {
  return new Intl.DateTimeFormat("es-PE", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

/** Valor para <input type="datetime-local"> en hora local. */
export function paraInputDateTime(d: Date = new Date()) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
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

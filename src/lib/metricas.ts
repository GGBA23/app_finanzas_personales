import type { CompraCuotas, Cuenta, Moneda, Transaccion } from "./tipos";
import { paraInputDateTime } from "./formato.ts";

/*
 * Cálculos del Resumen. Todo va por moneda, sin convertir (regla 5), y con días
 * y meses de Lima. Las transferencias (pagar la tarjeta, cambiar dólares) mueven
 * dinero propio: no son ingreso ni gasto.
 */

export type Movimiento = Pick<
  Transaccion,
  | "tipo"
  | "cuenta_id"
  | "cuenta_destino_id"
  | "categoria_id"
  | "monto"
  | "moneda"
  | "tipo_cambio"
  | "moneda_destino"
  | "fecha"
> & { id?: number };

export type Nivel = { etiqueta: string; tono: "bien" | "atencion" | "critico" };

/** Meses cerrados que entran en los promedios. */
export const MESES_PROMEDIO = 3;
/** Si el primer registro es de este día o antes, ese mes cuenta como completo. */
const DIA_TOLERANCIA = 3;

export const diaLima = (fecha: string | Date) => paraInputDateTime(new Date(fecha)).slice(0, 10);

/** sumarMeses("2026-12", -1) → "2026-11" */
export function sumarMeses(mes: string, n: number) {
  const [a, m] = mes.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1 + n, 1)).toISOString().slice(0, 7);
}

export function diasDelMes(mes: string) {
  const [a, m] = mes.split("-").map(Number);
  return new Date(Date.UTC(a, m, 0)).getUTCDate();
}

export function diasEntre(desde: string, hasta: string) {
  return Math.round((Date.parse(hasta) - Date.parse(desde)) / 86_400_000);
}

const redondear = (n: number) => Math.round(n * 100) / 100;

function sumar(movs: Movimiento[], tipo: "ingreso" | "gasto", moneda: Moneda, mes: string) {
  return redondear(
    movs
      .filter((t) => t.tipo === tipo && t.moneda === moneda && diaLima(t.fecha).startsWith(mes))
      .reduce((s, t) => s + Number(t.monto), 0),
  );
}

/**
 * Últimos meses cerrados que sirven para promediar: el mes en curso no entra
 * (está a medias), tampoco el mes en que se empezó a registrar si ya iba
 * avanzado, ni un mes sin ningún gasto anotado.
 */
export function mesesCerrados(
  movs: Movimiento[],
  moneda: Moneda,
  hoy: string,
  primerDia: string | null,
) {
  if (!primerDia) return [];
  const primerMes =
    Number(primerDia.slice(8)) <= DIA_TOLERANCIA
      ? primerDia.slice(0, 7)
      : sumarMeses(primerDia.slice(0, 7), 1);

  return Array.from({ length: MESES_PROMEDIO }, (_, i) => sumarMeses(hoy.slice(0, 7), -1 - i))
    .filter((mes) => mes >= primerMes)
    .map((mes) => ({
      mes,
      ingresos: sumar(movs, "ingreso", moneda, mes),
      gastos: sumar(movs, "gasto", moneda, mes),
    }))
    .filter((m) => m.gastos > 0);
}

export type MesCerrado = ReturnType<typeof mesesCerrados>[number];

export function ahorroDelMes(
  movs: Movimiento[],
  moneda: Moneda,
  hoy: string,
  cerrados: MesCerrado[],
) {
  const ingresos = sumar(movs, "ingreso", moneda, hoy.slice(0, 7));
  const gastos = sumar(movs, "gasto", moneda, hoy.slice(0, 7));
  const ingresosCerrados = cerrados.reduce((s, m) => s + m.ingresos, 0);
  const gastosCerrados = cerrados.reduce((s, m) => s + m.gastos, 0);
  // El nivel sale de meses cerrados: antes del sueldo, el mes en curso siempre parece crítico.
  const tasaCerrada =
    ingresosCerrados > 0 ? (ingresosCerrados - gastosCerrados) / ingresosCerrados : null;
  return {
    ingresos,
    gastos,
    monto: redondear(ingresos - gastos),
    tasa: ingresos > 0 ? (ingresos - gastos) / ingresos : null,
    tasaCerrada,
    nivel:
      tasaCerrada !== null && cerrados.length >= MESES_PROMEDIO ? nivelAhorro(tasaCerrada) : null,
  };
}

export function nivelAhorro(tasa: number): Nivel {
  if (tasa < 0) return { etiqueta: "Crítico", tono: "critico" };
  if (tasa < 0.1) return { etiqueta: "Atención", tono: "atencion" };
  if (tasa <= 0.2) return { etiqueta: "Sano", tono: "bien" };
  return { etiqueta: "Muy bueno", tono: "bien" };
}

/** Meses que alcanza el dinero disponible al ritmo de gasto promedio. */
export function mesesCubiertos(disponible: number, cerrados: MesCerrado[]) {
  if (cerrados.length === 0) return null;
  const gastoPromedio = redondear(cerrados.reduce((s, m) => s + m.gastos, 0) / cerrados.length);
  const meses = Math.max(0, disponible) / gastoPromedio;
  return {
    meses,
    gastoPromedio,
    nivel: cerrados.length >= MESES_PROMEDIO ? nivelCobertura(meses) : null,
  };
}

export function nivelCobertura(meses: number): Nivel {
  if (meses < 1) return { etiqueta: "Crítico", tono: "critico" };
  if (meses < 3) return { etiqueta: "Atención", tono: "atencion" };
  return { etiqueta: "Sano", tono: "bien" };
}

export function nivelUso(porcentaje: number): Nivel {
  const etiqueta = `${Math.round(porcentaje)}% de la línea`;
  if (porcentaje > 90) return { etiqueta, tono: "critico" };
  if (porcentaje > 30) return { etiqueta, tono: "atencion" };
  return { etiqueta, tono: "bien" };
}

/** Gasto acumulado día a día de un mes, hasta `ultimoDia`. */
export function acumuladoPorDia(
  movs: Movimiento[],
  moneda: Moneda,
  mes: string,
  ultimoDia = diasDelMes(mes),
) {
  const dias = new Array<number>(ultimoDia).fill(0);
  for (const t of movs) {
    const dia = diaLima(t.fecha);
    if (t.tipo !== "gasto" || t.moneda !== moneda || !dia.startsWith(mes)) continue;
    const i = Number(dia.slice(8)) - 1;
    if (i < ultimoDia) dias[i] += Number(t.monto);
  }
  let total = 0;
  return dias.map((d) => (total = redondear(total + d)));
}

/** Gasto del mes por categoría, de mayor a menor; lo que no entra se junta en "Otras". */
export function gastoPorCategoria(
  movs: Movimiento[],
  moneda: Moneda,
  mes: string,
  nombres: Map<number, string>,
  maximo = 6,
) {
  const totales = new Map<string, number>();
  for (const t of movs) {
    if (t.tipo !== "gasto" || t.moneda !== moneda || !diaLima(t.fecha).startsWith(mes)) continue;
    const nombre = (t.categoria_id && nombres.get(t.categoria_id)) || "Sin categoría";
    totales.set(nombre, (totales.get(nombre) ?? 0) + Number(t.monto));
  }
  const filas = [...totales]
    .map(([nombre, monto]) => ({ nombre, monto: redondear(monto) }))
    .sort((a, b) => b.monto - a.monto);
  if (filas.length <= maximo) return filas;
  const resto = filas.slice(maximo - 1).reduce((s, f) => s + f.monto, 0);
  return [...filas.slice(0, maximo - 1), { nombre: "Otras categorías", monto: redondear(resto) }];
}

type CuentaBase = Pick<Cuenta, "id" | "tipo" | "moneda">;

/** Cuánto movió una transacción el neto (dinero − deuda) de las cuentas dadas, en una moneda. */
function efectoEnNeto(t: Movimiento, cuentas: Map<number, CuentaBase>, moneda: Moneda) {
  const origen = cuentas.get(t.cuenta_id);
  const destino = t.cuenta_destino_id ? cuentas.get(t.cuenta_destino_id) : undefined;
  const monto = Number(t.monto);
  let efecto = 0;
  // Igual que las vistas de saldos: en una tarjeta solo cuentan consumos y pagos.
  if (origen && t.moneda === moneda && (t.tipo === "gasto" || origen.tipo !== "tarjeta_credito")) {
    efecto += t.tipo === "ingreso" ? monto : -monto;
  }
  if (destino && t.tipo === "transferencia") {
    const monedaDestino =
      destino.tipo === "tarjeta_credito" ? (t.moneda_destino ?? destino.moneda) : destino.moneda;
    if (monedaDestino === moneda) efecto += redondear(monto * Number(t.tipo_cambio ?? 1));
  }
  return efecto;
}

/** Lo que entró y salió de una cuenta en un mes, en su moneda, con transferencias incluidas. */
export function flujoDelMes(movs: Movimiento[], cuenta: CuentaBase, mes: string) {
  const sola = new Map([[cuenta.id, cuenta]]);
  let entro = 0;
  let salio = 0;
  for (const t of movs) {
    if (!diaLima(t.fecha).startsWith(mes)) continue;
    const efecto = efectoEnNeto(t, sola, cuenta.moneda);
    if (efecto > 0) entro += efecto;
    else salio -= efecto;
  }
  return { entro: redondear(entro), salio: redondear(salio) };
}

/** Neto al cierre de cada mes (el último punto es hoy), restando hacia atrás los movimientos. */
export function netoPorMes(
  netoHoy: number,
  movs: Movimiento[],
  cuentas: Map<number, CuentaBase>,
  moneda: Moneda,
  hoy: string,
  primerDia: string | null,
  meses = 6,
) {
  const puntos: { mes: string; monto: number }[] = [];
  let neto = netoHoy;
  let mes = hoy.slice(0, 7);
  for (let i = 0; i < meses && primerDia && mes >= primerDia.slice(0, 7); i++) {
    puntos.unshift({ mes, monto: redondear(neto) });
    neto -= movs
      .filter((t) => diaLima(t.fecha).startsWith(mes))
      .reduce((s, t) => s + efectoEnNeto(t, cuentas, moneda), 0);
    mes = sumarMeses(mes, -1);
  }
  return puntos;
}

// ---------------------------------------------------------------------------
// Ciclo de la tarjeta
// ---------------------------------------------------------------------------

/**
 * Cronograma que publica el BCP para sus Visa con cierre 25: el banco corre las
 * fechas por fines de semana y feriados. Mes de facturación → [cierre, pago].
 * Al salir el de otro año, se agregan aquí sus filas; sin fila, se estima.
 */
const CRONOGRAMA_BCP_VISA_25: Record<string, [cierre: string, pago: string]> = {
  "2026-01": ["2026-01-23", "2026-02-23"],
  "2026-02": ["2026-02-25", "2026-03-23"],
  "2026-03": ["2026-03-25", "2026-04-21"],
  "2026-04": ["2026-04-24", "2026-05-20"],
  "2026-05": ["2026-05-25", "2026-06-22"],
  "2026-06": ["2026-06-25", "2026-07-21"],
  "2026-07": ["2026-07-24", "2026-08-20"],
  "2026-08": ["2026-08-25", "2026-09-22"],
  "2026-09": ["2026-09-25", "2026-10-20"],
  "2026-10": ["2026-10-23", "2026-11-23"],
  "2026-11": ["2026-11-25", "2026-12-22"],
  "2026-12": ["2026-12-24", "2027-01-20"],
};

type TarjetaConFechas = Pick<Cuenta, "fecha_corte" | "fecha_pago" | "banco"> & {
  /** Sale del número de tarjeta asociado a la cuenta. */
  red?: string | null;
};

export type Ciclo = {
  /** Primer día de consumos. */
  inicio: string;
  /** Último día de consumos (incluido). */
  cierre: string;
  pago: string | null;
  /** false: calculado con los días guardados en la cuenta, no con el cronograma del banco. */
  exacto: boolean;
};

function cierreYPago(t: TarjetaConFechas, corte: number, mes: string) {
  const fila =
    t.banco === "BCP" && t.red === "visa" && corte === 25 ? CRONOGRAMA_BCP_VISA_25[mes] : undefined;
  if (fila) return { cierre: fila[0], pago: fila[1], exacto: true };

  const dia = (m: string, d: number) =>
    `${m}-${String(Math.min(d, diasDelMes(m))).padStart(2, "0")}`;
  const pago = t.fecha_pago
    ? dia(t.fecha_pago > corte ? mes : sumarMeses(mes, 1), t.fecha_pago)
    : null;
  return { cierre: dia(mes, corte), pago, exacto: false };
}

const diaSiguiente = (dia: string) =>
  new Date(Date.parse(dia) + 86_400_000).toISOString().slice(0, 10);

/** Mes de facturación del ciclo al que entra un consumo hecho ese día. */
export function mesDeFacturacion(t: TarjetaConFechas, dia: string) {
  const mes = dia.slice(0, 7);
  // El día del cierre todavía suma al ciclo que termina.
  return cierreDelMes(t, mes).cierre >= dia ? mes : sumarMeses(mes, 1);
}

/** Cierre y pago de un mes de facturación; sin día de corte, cierra a fin de mes. */
export function cierreDelMes(t: TarjetaConFechas, mes: string) {
  return cierreYPago(t, t.fecha_corte ?? 31, mes);
}

/** El último ciclo ya cerrado (lo que toca pagar) y el que está corriendo. */
export function ciclosDeTarjeta(t: TarjetaConFechas, hoy: string) {
  const corte = t.fecha_corte;
  if (!corte) return null;
  const ciclo = (mes: string): Ciclo => ({
    inicio: diaSiguiente(cierreYPago(t, corte, sumarMeses(mes, -1)).cierre),
    ...cierreYPago(t, corte, mes),
  });
  const abierto = mesDeFacturacion(t, hoy);
  return { cerrado: ciclo(sumarMeses(abierto, -1)), abierto: ciclo(abierto) };
}

/**
 * Reparte la deuda de hoy entre lo que ya se facturó y sigue sin pagar, lo del
 * ciclo que está corriendo y las cuotas de ciclos siguientes. Los pagos
 * posteriores al cierre bajan primero lo facturado; un saldo anterior sin
 * cuotas cuenta como facturado.
 */
export function repartirDeuda(
  deuda: number,
  movs: Movimiento[],
  tarjeta: CuentaBase,
  moneda: Moneda,
  ciclos: { cerrado: Pick<Ciclo, "cierre">; abierto: Pick<Ciclo, "cierre"> },
  cuotas: Cuota[] = [],
) {
  let enCurso = 0;
  let futuras = 0;
  for (const t of movs) {
    if (t.tipo !== "gasto" || t.cuenta_id !== tarjeta.id || t.moneda !== moneda) continue;
    if (diaLima(t.fecha) > ciclos.cerrado.cierre) enCurso += Number(t.monto);
  }
  for (const c of cuotas) {
    if (c.compra.cuenta_id !== tarjeta.id || c.compra.moneda !== moneda) continue;
    if (c.cierre > ciclos.abierto.cierre) futuras += c.monto;
    else if (c.cierre > ciclos.cerrado.cierre) enCurso += c.monto;
  }
  // deuda = facturado − pagos posteriores + ciclo en curso + cuotas futuras
  const porPagar = redondear(Math.max(0, deuda - enCurso - futuras));
  return {
    porPagar,
    nuevo: redondear(deuda - porPagar - futuras),
    futuras: redondear(futuras),
  };
}

// ---------------------------------------------------------------------------
// Compras en cuotas
// ---------------------------------------------------------------------------

export type Cuota = {
  compra: CompraCuotas;
  /** Como la numera el banco: la 7 de 18, aunque sea la primera registrada. */
  numero: number;
  monto: number;
  cierre: string;
  pago: string | null;
  exacto: boolean;
};

/** Cada cuota de una compra con el cierre en que se factura. */
export function cuotasDeCompra(compra: CompraCuotas, tarjeta: TarjetaConFechas): Cuota[] {
  const primera = compra.primera_cuota.slice(0, 7);
  return Array.from({ length: compra.cuotas }, (_, i) => ({
    compra,
    numero: (compra.cuotas_pagadas ?? 0) + i + 1,
    monto: Number(compra.monto_cuota),
    ...cierreDelMes(tarjeta, sumarMeses(primera, i)),
  }));
}

/**
 * Movimientos para medir el gasto: una compra en cuotas no pesa completa el día
 * de la compra, sino una cuota por mes, en su cierre y solo cuando ya llegó.
 */
export function gastosConCuotas(movs: Movimiento[], cuotas: Cuota[], hoy: string): Movimiento[] {
  return [
    ...sinPasadosACuotas(movs, cuotas),
    ...cuotas
      .filter((c) => c.cierre <= hoy)
      .map(({ compra, monto, cierre }) => ({
        tipo: "gasto" as const,
        cuenta_id: compra.cuenta_id,
        cuenta_destino_id: null,
        categoria_id: compra.categoria_id,
        monto,
        moneda: compra.moneda,
        tipo_cambio: null,
        fecha: `${cierre}T12:00:00-05:00`,
      })),
  ];
}

/** Quita los gastos que se pasaron a cuotas: la deuda ya cuenta sus cuotas. */
export function sinPasadosACuotas(movs: Movimiento[], cuotas: Cuota[]) {
  const pasados = new Set(cuotas.map((c) => c.compra.transaccion_id));
  return movs.filter((t) => t.id === undefined || !pasados.has(t.id));
}

/**
 * Movimientos para reconstruir el neto: la deuda nace entera el día de la
 * compra, por el total de sus cuotas. Las compras de antes de la app no tienen
 * movimiento: su deuda se da por existente desde el inicio.
 */
export function movimientosParaNeto(movs: Movimiento[], compras: CompraCuotas[]) {
  const totales = new Map(
    compras.map((c) => [c.transaccion_id, redondear(Number(c.monto_cuota) * c.cuotas)]),
  );
  return movs.map((t) => {
    const total = t.id === undefined ? undefined : totales.get(t.id);
    return total === undefined ? t : { ...t, monto: total };
  });
}

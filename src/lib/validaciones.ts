import { MONEDAS_TARJETA, type Cuenta, type Moneda, type TipoTransaccion } from "./tipos.ts";

export type EntradaTransaccion = {
  tipo: TipoTransaccion;
  cuenta_id: number | null;
  cuenta_destino_id: number | null;
  categoria_id: number | null;
  monto: number | null;
  tipo_cambio: number | null;
  fecha: string | null;
  /** Moneda del monto. Por defecto, la de la cuenta de origen. */
  moneda?: Moneda | null;
  /** Pago de tarjeta: moneda de la deuda que se paga. Por defecto, la de la tarjeta. */
  moneda_destino?: Moneda | null;
};

/**
 * Moneda en que llega una transferencia: la de la cuenta destino o, en un pago
 * de tarjeta bimoneda, la de la deuda que se paga.
 */
export function monedaDeLlegada(
  destino: Pick<Cuenta, "tipo" | "moneda">,
  monedaDestino?: Moneda | null,
): Moneda {
  return destino.tipo === "tarjeta_credito" && monedaDestino ? monedaDestino : destino.moneda;
}

export type ResultadoValidacion = {
  errores: string[];
  /** Situaciones que NO bloquean el registro (regla 6.5). */
  advertencias: string[];
};

/**
 * Reglas de la sección 6 del documento de negocio, reforzadas en el cliente
 * y en el servidor. La base tiene los check constraints equivalentes.
 */
export function validarTransaccion(
  entrada: EntradaTransaccion,
  cuentas: Cuenta[],
): ResultadoValidacion {
  const errores: string[] = [];
  const advertencias: string[] = [];

  const origen = cuentas.find((c) => c.id === entrada.cuenta_id) ?? null;
  const destino = cuentas.find((c) => c.id === entrada.cuenta_destino_id) ?? null;

  if (!origen) errores.push("Elige la cuenta de origen.");

  // Regla 5: el monto va en la moneda de la cuenta. Excepción: la tarjeta de
  // crédito bimoneda acepta consumos en soles y en dólares (migración 07).
  const moneda = entrada.moneda ?? origen?.moneda;
  if (origen && moneda && moneda !== origen.moneda) {
    const bimoneda =
      entrada.tipo === "gasto" &&
      origen.tipo === "tarjeta_credito" &&
      MONEDAS_TARJETA.includes(moneda);
    if (!bimoneda) {
      errores.push(
        `El monto está en ${moneda}, pero ${origen.nombre} es una cuenta en ${origen.moneda}.`,
      );
    }
  }
  if (entrada.moneda_destino) {
    if (entrada.tipo !== "transferencia" || destino?.tipo !== "tarjeta_credito") {
      errores.push("Elegir qué deuda pagar solo aplica a un pago de tarjeta de crédito.");
    } else if (!MONEDAS_TARJETA.includes(entrada.moneda_destino)) {
      errores.push("La deuda de una tarjeta se paga en soles o en dólares.");
    }
  }

  // 6.1 — monto siempre positivo
  if (entrada.monto === null || Number.isNaN(entrada.monto)) {
    errores.push("Ingresa un monto.");
  } else if (entrada.monto <= 0) {
    errores.push("El monto debe ser mayor a cero.");
  }

  // 6.6 — toda transacción necesita fecha
  if (!entrada.fecha) errores.push("Ingresa la fecha del movimiento.");

  if (entrada.tipo === "transferencia") {
    // 6.2 / chk_transferencia_cuentas
    if (!destino) {
      errores.push("Elige la cuenta de destino.");
    } else if (destino.id === entrada.cuenta_id) {
      errores.push("La cuenta de origen y la de destino deben ser distintas.");
    }
    // chk_categoria_segun_tipo
    if (entrada.categoria_id) {
      errores.push("Una transferencia no lleva categoría.");
    }
    // 6.4 — tipo de cambio obligatorio entre monedas distintas
    const llegada = destino ? monedaDeLlegada(destino, entrada.moneda_destino) : null;
    if (origen && llegada && origen.moneda !== llegada) {
      if (!entrada.tipo_cambio || entrada.tipo_cambio <= 0) {
        errores.push(
          destino?.tipo === "tarjeta_credito"
            ? `Pagas deuda en ${llegada} desde una cuenta en ${origen.moneda}: indica cuánto bajó la deuda.`
            : `Transferencia de ${origen.moneda} a ${llegada}: indica cuánto llegó.`,
        );
      }
    } else if (entrada.tipo_cambio) {
      advertencias.push(
        "Origen y destino usan la misma moneda: se ignora el tipo de cambio.",
      );
    }
    // Las vistas de saldo solo contemplan la tarjeta como destino (pago) y
    // sus gastos. Una salida desde tarjeta (adelanto) no se reflejaría.
    if (origen?.tipo === "tarjeta_credito") {
      errores.push(
        "No se puede transferir desde una tarjeta de crédito. El pago de tarjeta va de una cuenta de dinero disponible hacia la tarjeta.",
      );
    }
  } else {
    // 6.3 — ingreso/gasto no llevan cuenta destino
    if (entrada.cuenta_destino_id) {
      errores.push("Un ingreso o gasto no lleva cuenta de destino.");
    }
    if (!entrada.categoria_id) {
      errores.push("Elige una categoría.");
    }
    if (entrada.tipo_cambio) {
      errores.push("El tipo de cambio solo aplica a transferencias entre monedas distintas.");
    }
    if (entrada.tipo === "ingreso" && origen?.tipo === "tarjeta_credito") {
      errores.push(
        "Un ingreso no aplica a una tarjeta de crédito. Si es un pago de la tarjeta, regístralo como transferencia.",
      );
    }
  }

  return { errores, advertencias };
}

export type EntradaCuotas = {
  descripcion: string;
  categoria_id: number | null;
  moneda: Moneda;
  monto_cuota: number;
  /** Número de la próxima cuota, como en el estado de cuenta: la 7… */
  actual: number;
  /** …de 18. */
  total: number;
  /** Mes en que se factura esa cuota, "2026-12". */
  mes: string;
};

/** Compra en cuotas: solo en tarjetas, en soles o dólares (como la deuda bimoneda). */
export function validarCompraCuotas(e: EntradaCuotas, cuenta: Pick<Cuenta, "tipo" | "moneda">) {
  const errores: string[] = [];
  if (cuenta.tipo !== "tarjeta_credito") {
    errores.push("Las cuotas solo aplican a una tarjeta de crédito.");
  }
  if (!e.descripcion) errores.push("Escribe qué compraste.");
  if (!e.categoria_id) errores.push("Elige una categoría.");
  if (e.moneda !== cuenta.moneda && !MONEDAS_TARJETA.includes(e.moneda)) {
    errores.push("Las cuotas van en soles o en dólares.");
  }
  if (!(e.monto_cuota > 0) || !Number.isFinite(e.monto_cuota)) {
    errores.push("El monto de la cuota debe ser mayor a cero.");
  }
  if (!Number.isInteger(e.total) || e.total < 1 || e.total > 60) {
    errores.push("El total de cuotas debe estar entre 1 y 60.");
  } else if (!Number.isInteger(e.actual) || e.actual < 1 || e.actual > e.total) {
    errores.push(`La cuota que te toca debe estar entre 1 y ${e.total}.`);
  }
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(e.mes)) {
    errores.push("Elige en qué pago te cobran esa cuota.");
  }
  return errores;
}

/** Regla 6.5: se advierte, nunca se bloquea. */
export function advertenciaCredito(
  monto: number,
  creditoDisponible: number,
  nombreCuenta: string,
) {
  if (monto <= creditoDisponible) return null;
  return `Este gasto supera el crédito disponible de ${nombreCuenta}. Se registró de todos modos.`;
}

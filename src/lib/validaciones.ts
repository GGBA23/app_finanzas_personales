import type { Cuenta, TipoTransaccion } from "./tipos";

export type EntradaTransaccion = {
  tipo: TipoTransaccion;
  cuenta_id: number | null;
  cuenta_destino_id: number | null;
  categoria_id: number | null;
  monto: number | null;
  tipo_cambio: number | null;
  fecha: string | null;
};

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
    if (origen && destino && origen.moneda !== destino.moneda) {
      if (!entrada.tipo_cambio || entrada.tipo_cambio <= 0) {
        errores.push(
          `Transferencia de ${origen.moneda} a ${destino.moneda}: ingresa el tipo de cambio.`,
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

/** Regla 6.5: se advierte, nunca se bloquea. */
export function advertenciaCredito(
  monto: number,
  creditoDisponible: number,
  nombreCuenta: string,
) {
  if (monto <= creditoDisponible) return null;
  return `Este gasto supera el crédito disponible de ${nombreCuenta}. Se registró de todos modos.`;
}

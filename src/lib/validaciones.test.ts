import { test } from "node:test";
import assert from "node:assert/strict";
import { validarCompraCuotas, validarTransaccion, type EntradaTransaccion } from "./validaciones.ts";
import type { Cuenta } from "./tipos.ts";

function cuenta(id: number, tipo: Cuenta["tipo"], moneda: Cuenta["moneda"]): Cuenta {
  return {
    id,
    nombre: `Cuenta ${id}`,
    tipo,
    moneda,
    saldo_inicial: 0,
    activa: true,
    limite_credito: tipo === "tarjeta_credito" ? 1000 : null,
    fecha_corte: null,
    fecha_pago: null,
    creado_en: "2026-01-01T00:00:00Z",
  } as Cuenta;
}

const SOLES = cuenta(1, "debito", "PEN");
const DOLARES = cuenta(2, "ahorro", "USD");
const TARJETA = cuenta(3, "tarjeta_credito", "PEN");
const CUENTAS = [SOLES, DOLARES, TARJETA];

const base: EntradaTransaccion = {
  tipo: "gasto",
  cuenta_id: TARJETA.id,
  cuenta_destino_id: null,
  categoria_id: 1,
  monto: 22.13,
  tipo_cambio: null,
  fecha: "2026-12-20T10:00",
};

test("la tarjeta de crédito acepta un consumo en dólares", () => {
  assert.deepEqual(validarTransaccion({ ...base, moneda: "USD" }, CUENTAS).errores, []);
});

test("una cuenta en soles no acepta un gasto en dólares", () => {
  const { errores } = validarTransaccion({ ...base, cuenta_id: SOLES.id, moneda: "USD" }, CUENTAS);
  assert.equal(errores.length, 1);
  assert.match(errores[0], /en USD/);
});

test("la tarjeta no acepta euros", () => {
  assert.equal(validarTransaccion({ ...base, moneda: "EUR" }, CUENTAS).errores.length, 1);
});

const pago: EntradaTransaccion = {
  ...base,
  tipo: "transferencia",
  categoria_id: null,
  cuenta_id: DOLARES.id,
  cuenta_destino_id: TARJETA.id,
};

test("pagar la deuda en dólares desde la cuenta en dólares no pide tipo de cambio", () => {
  assert.deepEqual(validarTransaccion({ ...pago, moneda_destino: "USD" }, CUENTAS).errores, []);
});

test("pagar la deuda en dólares desde soles pide cuánto bajó la deuda", () => {
  const sinTc = validarTransaccion({ ...pago, cuenta_id: SOLES.id, moneda_destino: "USD" }, CUENTAS);
  assert.match(sinTc.errores.join(" "), /cuánto bajó la deuda/);
  const conTc = validarTransaccion(
    { ...pago, cuenta_id: SOLES.id, moneda_destino: "USD", tipo_cambio: 1 / 3.4 },
    CUENTAS,
  );
  assert.deepEqual(conTc.errores, []);
});

test("elegir qué deuda pagar solo aplica a una tarjeta", () => {
  const { errores } = validarTransaccion(
    { ...pago, cuenta_id: SOLES.id, cuenta_destino_id: DOLARES.id, moneda_destino: "USD", tipo_cambio: 0.3 },
    CUENTAS,
  );
  assert.match(errores.join(" "), /solo aplica a un pago de tarjeta/);
});

test("compra en cuotas: solo en tarjeta, con monto, cuotas y mes válidos", () => {
  const tarjeta = { tipo: "tarjeta_credito", moneda: "PEN" } as const;
  const bien = {
    descripcion: "Laptop",
    categoria_id: 1,
    moneda: "PEN",
    monto_cuota: 200,
    actual: 1,
    total: 6,
    mes: "2026-12",
  } as const;
  assert.deepEqual(validarCompraCuotas(bien, tarjeta), []);
  assert.deepEqual(validarCompraCuotas({ ...bien, moneda: "USD" }, tarjeta), []);
  assert.equal(validarCompraCuotas(bien, { tipo: "debito", moneda: "PEN" }).length, 1);
  assert.equal(validarCompraCuotas({ ...bien, moneda: "EUR" }, tarjeta).length, 1);
  // La 7 de 18, como en el estado de cuenta; nunca la 19 de 18 ni la 0
  assert.deepEqual(validarCompraCuotas({ ...bien, actual: 7, total: 18 }, tarjeta), []);
  assert.equal(validarCompraCuotas({ ...bien, actual: 19, total: 18 }, tarjeta).length, 1);
  assert.equal(validarCompraCuotas({ ...bien, actual: 0, total: 18 }, tarjeta).length, 1);
  assert.equal(
    validarCompraCuotas(
      { descripcion: "", categoria_id: null, moneda: "PEN", monto_cuota: NaN, actual: 1, total: 2.5, mes: "2026-13" },
      tarjeta,
    ).length,
    5,
  );
});

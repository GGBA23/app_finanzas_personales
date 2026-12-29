import { test } from "node:test";
import assert from "node:assert/strict";
import {
  acumuladoPorDia,
  ahorroDelMes,
  ciclosDeTarjeta,
  cuotasDeCompra,
  flujoDelMes,
  gastosConCuotas,
  movimientosParaNeto,
  sinPasadosACuotas,
  gastoPorCategoria,
  mesesCerrados,
  mesesCubiertos,
  netoPorMes,
  nivelAhorro,
  nivelCobertura,
  repartirDeuda,
  type Movimiento,
} from "./metricas.ts";
import type { CompraCuotas } from "./tipos.ts";

const HOY = "2026-12-28";
const CICLOS = { cerrado: { cierre: "2026-12-24" }, abierto: { cierre: "2027-01-25" } };

function mov(tipo: Movimiento["tipo"], dia: string, monto: number, extra: Partial<Movimiento> = {}) {
  return {
    tipo,
    monto,
    cuenta_id: 1,
    cuenta_destino_id: null,
    categoria_id: null,
    moneda: "PEN",
    tipo_cambio: null,
    fecha: `${dia}T12:00:00-05:00`,
    ...extra,
  } satisfies Movimiento;
}

const debito = { id: 1, tipo: "debito", moneda: "PEN" } as const;
const visa = { id: 2, tipo: "tarjeta_credito", moneda: "PEN" } as const;
const dolares = { id: 3, tipo: "ahorro", moneda: "USD" } as const;

test("el promedio usa los 3 últimos meses cerrados, sin el mes en curso ni transferencias", () => {
  const movs = [
    mov("gasto", "2026-08-10", 9000),
    mov("gasto", "2026-09-10", 1000),
    mov("gasto", "2026-10-10", 2000),
    mov("gasto", "2026-11-10", 2500, { cuenta_id: 2 }), // con tarjeta también es gasto
    mov("gasto", "2026-11-30", 500),
    mov("transferencia", "2026-11-20", 7000, { cuenta_destino_id: 2 }),
    mov("gasto", "2026-11-12", 300, { moneda: "USD" }),
    mov("gasto", "2026-12-10", 8000),
  ];
  const r = mesesCubiertos(5000, mesesCerrados(movs, "PEN", HOY, "2026-08-01"));
  assert.equal(r?.gastoPromedio, 2000);
  assert.equal(r?.meses, 2.5);
  assert.equal(r?.nivel?.etiqueta, "Atención");
});

test("un mes empezado a medias o sin gastos no entra al promedio", () => {
  const movs = [mov("gasto", "2026-10-20", 100), mov("gasto", "2026-11-10", 3000)];
  assert.deepEqual(
    mesesCerrados(movs, "PEN", HOY, "2026-10-20").map((m) => m.mes),
    ["2026-11"],
  );
  assert.deepEqual(
    mesesCerrados(movs, "PEN", HOY, "2026-08-02").map((m) => m.mes),
    ["2026-11", "2026-10"],
  );
  assert.equal(mesesCubiertos(5000, mesesCerrados(movs, "PEN", HOY, "2026-12-01")), null);
  assert.equal(mesesCubiertos(5000, []), null);
});

test("con menos de 3 meses hay número pero no nivel", () => {
  const r = mesesCubiertos(6000, [{ mes: "2026-11", ingresos: 0, gastos: 3000 }]);
  assert.equal(r?.meses, 2);
  assert.equal(r?.nivel, null);
});

test("ahorro del mes: monto y tasa del mes en curso, nivel de los cerrados", () => {
  const cerrados = ["2026-11", "2026-10", "2026-09"].map((mes) => ({
    mes,
    ingresos: 4000,
    gastos: 3400,
  }));
  const movs = [mov("ingreso", "2026-12-01", 4200), mov("gasto", "2026-12-05", 2480)];
  const a = ahorroDelMes(movs, "PEN", HOY, cerrados);
  assert.equal(a.monto, 1720);
  assert.equal(Math.round((a.tasa ?? 0) * 100), 41);
  assert.equal(a.nivel?.etiqueta, "Sano");
  assert.equal(ahorroDelMes([mov("gasto", "2026-12-05", 50)], "PEN", HOY, []).tasa, null);
});

test("los límites de cada nivel no dejan huecos", () => {
  assert.deepEqual(
    [-0.01, 0, 0.0999, 0.1, 0.2, 0.21].map((t) => nivelAhorro(t).etiqueta),
    ["Crítico", "Atención", "Atención", "Sano", "Sano", "Muy bueno"],
  );
  assert.deepEqual(
    [0.9, 1, 2.9, 3].map((m) => nivelCobertura(m).etiqueta),
    ["Crítico", "Atención", "Atención", "Sano"],
  );
});

test("el ritmo acumula por día de Lima", () => {
  const movs = [
    mov("gasto", "2026-12-01", 10),
    mov("gasto", "2026-12-02", 5, { fecha: "2026-12-03T02:00:00Z" }), // 9 p. m. del día 2
  ];
  assert.deepEqual(acumuladoPorDia(movs, "PEN", "2026-12", 3), [10, 15, 15]);
});

test("las categorías se ordenan y el resto se junta", () => {
  const nombres = new Map([
    [1, "Comida"],
    [2, "Taxi"],
    [3, "Salud"],
  ]);
  const movs = [
    mov("gasto", "2026-12-01", 10, { categoria_id: 2 }),
    mov("gasto", "2026-12-01", 50, { categoria_id: 1 }),
    mov("gasto", "2026-12-01", 7, { categoria_id: 3 }),
    mov("gasto", "2026-12-01", 3),
  ];
  assert.deepEqual(gastoPorCategoria(movs, "PEN", "2026-12", nombres, 3), [
    { nombre: "Comida", monto: 50 },
    { nombre: "Taxi", monto: 10 },
    { nombre: "Otras categorías", monto: 10 },
  ]);
});

test("el neto hacia atrás: pagar la tarjeta no lo mueve, cambiar dólares sí", () => {
  const cuentas = new Map([debito, visa, dolares].map((c) => [c.id, c]));
  const movs = [
    mov("ingreso", "2026-10-05", 5000),
    mov("gasto", "2026-11-05", 1000, { cuenta_id: 2 }),
    mov("transferencia", "2026-12-05", 1000, { cuenta_destino_id: 2 }),
    mov("transferencia", "2026-12-06", 350, { cuenta_destino_id: 3, tipo_cambio: 0.2857142857 }),
  ];
  const pen = netoPorMes(3650, movs, cuentas, "PEN", HOY, "2026-10-05");
  assert.deepEqual(pen, [
    { mes: "2026-10", monto: 5000 },
    { mes: "2026-11", monto: 4000 },
    { mes: "2026-12", monto: 3650 },
  ]);
  assert.equal(netoPorMes(100, movs, cuentas, "USD", HOY, "2026-10-05")[1].monto, 0);
});

test("el flujo de una cuenta suma sus transferencias, cada una en su moneda", () => {
  const movs = [
    mov("ingreso", "2026-12-01", 5000),
    mov("gasto", "2026-12-05", 200.5),
    mov("gasto", "2026-12-06", 80, { cuenta_id: 2 }), // con la tarjeta: no sale de esta cuenta
    mov("transferencia", "2026-12-10", 340, { cuenta_destino_id: 3, tipo_cambio: 1 / 3.4 }),
    mov("transferencia", "2026-12-11", 50, { cuenta_id: 4, cuenta_destino_id: 1 }),
    mov("gasto", "2026-11-30", 999),
  ];
  assert.deepEqual(flujoDelMes(movs, debito, "2026-12"), { entro: 5050, salio: 540.5 });
  assert.deepEqual(flujoDelMes(movs, dolares, "2026-12"), { entro: 100, salio: 0 });
});

test("Visa BCP con cierre 25: usa el cronograma del banco", () => {
  const t = { banco: "BCP", red: "visa", fecha_corte: 25, fecha_pago: 20 } as const;
  const c = ciclosDeTarjeta(t, HOY);
  assert.deepEqual(c?.cerrado, {
    inicio: "2026-11-26",
    cierre: "2026-12-24",
    pago: "2027-01-20",
    exacto: true,
  });
  assert.deepEqual(c?.abierto, {
    inicio: "2026-12-25",
    cierre: "2027-01-25",
    pago: "2027-02-20",
    exacto: false,
  });
  // El día del cierre el ciclo sigue abierto; al siguiente ya cerró.
  assert.equal(ciclosDeTarjeta(t, "2026-12-24")?.cerrado.cierre, "2026-11-25");
  assert.equal(ciclosDeTarjeta(t, "2026-12-25")?.cerrado.cierre, "2026-12-24");
});

test("otras tarjetas: fechas estimadas con los días de la cuenta", () => {
  const c = ciclosDeTarjeta({ banco: "BBVA", fecha_corte: 31, fecha_pago: 15 }, "2027-03-05");
  assert.deepEqual(c?.cerrado, {
    inicio: "2027-02-01",
    cierre: "2027-02-28",
    pago: "2027-03-15",
    exacto: false,
  });
  // Pago después del corte: cae en el mismo mes.
  const d = ciclosDeTarjeta({ banco: "BBVA", fecha_corte: 5, fecha_pago: 28 }, "2027-03-10");
  assert.equal(d?.cerrado.pago, "2027-03-28");
  assert.equal(ciclosDeTarjeta({ banco: "BBVA", fecha_corte: null, fecha_pago: 5 }, HOY), null);
});

test("la deuda se reparte entre lo facturado y el ciclo nuevo", () => {
  const movs = [
    mov("gasto", "2026-12-20", 1640, { cuenta_id: 2 }),
    mov("gasto", "2026-12-24", 0, { cuenta_id: 2 }),
    mov("gasto", "2026-12-26", 460, { cuenta_id: 2 }),
    mov("gasto", "2026-12-26", 20, { cuenta_id: 2, moneda: "USD" }),
  ];
  assert.deepEqual(repartirDeuda(2100, movs, visa, "PEN", CICLOS), {
    porPagar: 1640,
    nuevo: 460,
    futuras: 0,
  });
  // Se pagó todo lo facturado y algo más
  assert.deepEqual(repartirDeuda(400, movs, visa, "PEN", CICLOS), {
    porPagar: 0,
    nuevo: 400,
    futuras: 0,
  });
});

const VISA_BCP = { banco: "BCP", red: "visa", fecha_corte: 25, fecha_pago: 20 } as const;

function compra(extra: Partial<CompraCuotas> = {}): CompraCuotas {
  return {
    id: 1,
    cuenta_id: 2,
    transaccion_id: null,
    categoria_id: 1,
    descripcion: "Laptop",
    moneda: "PEN",
    monto_cuota: 200,
    cuotas: 6,
    primera_cuota: "2026-12-01",
    creado_en: "",
    ...extra,
  };
}

test("cuotas de antes de la app: la deuda las suma todas; por pagar, solo la facturada", () => {
  const cuotas = cuotasDeCompra(compra(), VISA_BCP);
  assert.deepEqual(
    cuotas.map((c) => c.cierre),
    ["2026-12-24", "2027-01-25", "2027-02-25", "2027-03-25", "2027-04-25", "2027-05-25"],
  );
  assert.equal(cuotas[0].pago, "2027-01-20");
  // 300 consumidos antes del cierre + 100 después + 6 cuotas de 200 + 50 de saldo anterior
  const movs = [
    mov("gasto", "2026-12-10", 300, { cuenta_id: 2 }),
    mov("gasto", "2026-12-26", 100, { cuenta_id: 2 }),
  ];
  assert.deepEqual(repartirDeuda(1650, movs, visa, "PEN", CICLOS, cuotas), {
    porPagar: 550,
    nuevo: 300,
    futuras: 800,
  });
  // Al pagar los 550 no se tocan las cuotas que faltan
  assert.deepEqual(repartirDeuda(1100, movs, visa, "PEN", CICLOS, cuotas), {
    porPagar: 0,
    nuevo: 300,
    futuras: 800,
  });
});

test("las cuotas ya cobradas solo cambian la numeración", () => {
  const cuotas = cuotasDeCompra(compra({ cuotas: 12, cuotas_pagadas: 6 }), VISA_BCP);
  assert.equal(cuotas.length, 12);
  assert.equal(cuotas[0].numero, 7);
  assert.equal(cuotas[0].cierre, "2026-12-24");
  assert.equal(cuotas.at(-1)!.numero, 18);
  // Sin la migración 09 la columna no viene
  assert.equal(cuotasDeCompra(compra(), VISA_BCP)[0].numero, 1);
});

test("cada cuota es gasto en su cierre, no antes", () => {
  const cuotas = cuotasDeCompra(compra(), VISA_BCP);
  const gasto = (hoy: string) =>
    gastosConCuotas([], cuotas, hoy).reduce((s, t) => s + Number(t.monto), 0);
  assert.equal(gasto("2026-12-23"), 0);
  assert.equal(gasto("2026-12-24"), 200);
  assert.equal(gasto("2027-01-25"), 400);
});

test("un gasto pasado a cuotas no se cuenta dos veces", () => {
  const c = compra({ transaccion_id: 7, monto_cuota: 320, cuotas: 3, primera_cuota: "2027-01-01" });
  const movs = [
    mov("gasto", "2026-12-26", 900, { id: 7, cuenta_id: 2 }),
    mov("gasto", "2026-12-26", 40, { id: 8, cuenta_id: 2 }),
  ];
  const cuotas = cuotasDeCompra(c, VISA_BCP);
  assert.equal(acumuladoPorDia(gastosConCuotas(movs, cuotas, HOY), "PEN", "2026-12").at(-1), 40);
  // deuda = 40 + 3 × 320
  assert.deepEqual(
    repartirDeuda(1000, sinPasadosACuotas(movs, cuotas), visa, "PEN", CICLOS, cuotas),
    { porPagar: 0, nuevo: 360, futuras: 640 },
  );
  // En el neto, la deuda nace completa el día de la compra
  const cuentas = new Map([debito, visa].map((x) => [x.id, x]));
  assert.deepEqual(
    netoPorMes(-1000, movimientosParaNeto(movs, [c]), cuentas, "PEN", HOY, "2026-11-01"),
    [
      { mes: "2026-11", monto: 0 },
      { mes: "2026-12", monto: -1000 },
    ],
  );
});

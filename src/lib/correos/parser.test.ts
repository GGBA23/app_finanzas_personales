import { test } from "node:test";
import assert from "node:assert/strict";
import {
  esAvisoSinMovimiento,
  htmlATexto,
  leerCorreoBCP,
  leerFecha,
  leerMonto,
  montoProbable,
} from "./parser.ts";

/** Reproduce la estructura del correo del BCP: tabla de filas etiqueta | valor. */
function correo(titular: string, filas: [string, string][]) {
  const cuerpo = filas
    .map(
      ([etiqueta, valor]) =>
        `<tr><td style="font-size:12px">${etiqueta}</td><td align="right"><b>${valor}</b></td></tr>`,
    )
    .join("\n");
  return `<html><head><style>td{color:#333}</style></head><body>
    <table><tr><td><img alt="BCP"></td></tr>
    <tr><td>Hola <b>Cliente Ejemplo</b>,</td></tr>
    <tr><td><h2>${titular}</h2></td></tr>
    <tr><td>Por tu seguridad, te enviamos los <b>datos de tu operaci&oacute;n</b>.</td></tr>
    ${cuerpo}
    <tr><td>&iquest;No reconoces esta operaci&oacute;n? Comun&iacute;cate al (01) 311-9898 anexo *225</td></tr>
    </table></body></html>`;
}

const CONSUMO_DEBITO = correo(
  "Realizaste un consumo de <b>S/ 8.20</b> con tu <b>Tarjeta de D&eacute;bito BCP</b> en <b>OXXO VELASQUEZ</b>.",
  [
    ["Monto", ""],
    ["Total del consumo", "S/ 8.20"],
    ["Datos de la operaci&oacute;n", ""],
    ["Operaci&oacute;n realizada", "Consumo Tarjeta de D&eacute;bito"],
    ["Fecha y hora", "12 de diciembre de 2026 - 02:33 PM"],
    ["N&uacute;mero de Tarjeta de D&eacute;bito", "****4821"],
    ["Empresa", "OXXO VELASQUEZ"],
    ["N&uacute;mero de operaci&oacute;n", "01112233"],
  ],
);

const TRANSFERENCIA_TERCEROS = correo(
  "Realizaste una transferencia de <b>S/ 100.00</b> desde tu <b>Clasica.</b>",
  [
    ["Montos", ""],
    ["Monto transferido", "S/ 100.00"],
    ["Datos de la operaci&oacute;n", ""],
    ["Operaci&oacute;n realizada", "Transferencia a terceros BCP"],
    ["Fecha y hora", "12 de Diciembre de 2026 - 04:17 PM"],
    ["Enviado a", "Perez Rojas Ana M.<br>**** 3307<br>Moneda Soles"],
    ["Desde", "Clasica<br>**** 7310<br>Moneda Soles"],
    ["Mensaje", ""],
    ["Canal", "Banca M&oacute;vil BCP"],
    ["N&uacute;mero de operaci&oacute;n", "02223344"],
  ],
);

const TRANSFERENCIA_PROPIA = correo(
  "Realizaste una transferencia de <b>S/ 100.00</b> desde tu <b>Clasica.</b>",
  [
    ["Montos", ""],
    ["Monto transferido", "S/ 100.00"],
    ["Datos de la operaci&oacute;n", ""],
    ["Operaci&oacute;n realizada", "Transferencia entre mis cuentas"],
    ["Fecha y hora", "12 de Diciembre de 2026 - 03:05 PM"],
    ["Desde", "Clasica<br>**** 7310"],
    ["Enviado a", "Clasica<br>**** 6652"],
    ["Canal", "Banca M&oacute;vil BCP"],
    ["N&uacute;mero de operaci&oacute;n", "03334455"],
  ],
);

test("consumo con tarjeta de débito", () => {
  const r = leerCorreoBCP(htmlATexto(CONSUMO_DEBITO));
  assert.ok(r.ok, !r.ok ? r.motivo : "");
  assert.deepEqual(r.datos, {
    formato: "consumo_debito",
    operacion: "Consumo Tarjeta de Débito",
    monto: 8.2,
    moneda: "PEN",
    fecha: "2026-12-12T14:33:00-05:00",
    numeroOperacion: "01112233",
    origen: { tipo: "tarjeta_debito", digitos: "4821", nombre: null, moneda: null },
    destino: null,
    contraparte: "OXXO VELASQUEZ",
  });
});

test("transferencia a terceros", () => {
  const r = leerCorreoBCP(htmlATexto(TRANSFERENCIA_TERCEROS));
  assert.ok(r.ok, !r.ok ? r.motivo : "");
  assert.equal(r.datos.formato, "transferencia_terceros");
  assert.equal(r.datos.monto, 100);
  assert.equal(r.datos.fecha, "2026-12-12T16:17:00-05:00");
  assert.equal(r.datos.numeroOperacion, "02223344");
  // "desde tu Clasica." del titular no debe confundirse con la etiqueta "Desde".
  assert.deepEqual(r.datos.origen, {
    tipo: "cuenta",
    digitos: "7310",
    nombre: "Clasica",
    moneda: "PEN",
  });
  assert.deepEqual(r.datos.destino, {
    tipo: "cuenta",
    digitos: "3307",
    nombre: "Perez Rojas Ana M.",
    moneda: "PEN",
  });
  assert.equal(r.datos.contraparte, "Perez Rojas Ana M.");
});

test("transferencia entre mis cuentas", () => {
  const r = leerCorreoBCP(htmlATexto(TRANSFERENCIA_PROPIA));
  assert.ok(r.ok, !r.ok ? r.motivo : "");
  assert.equal(r.datos.formato, "transferencia_propia");
  assert.equal(r.datos.origen.digitos, "7310");
  assert.equal(r.datos.destino?.digitos, "6652");
  assert.equal(r.datos.contraparte, null);
  assert.equal(r.datos.fecha, "2026-12-12T15:05:00-05:00");
});

test("el mismo correo en texto plano (getPlainBody de Gmail)", () => {
  const plano = `Hola Cliente Ejemplo,
Realizaste un consumo de S/ 8.20 con tu Tarjeta de Débito BCP en OXXO VELASQUEZ.
Por tu seguridad, te enviamos los datos de tu operación.
Monto
Total del consumo
S/ 8.20
Datos de la operación
Operación realizada
Consumo Tarjeta de Débito
Fecha y hora
12 de diciembre de 2026 - 02:33 PM
Número de Tarjeta de Débito
****4821
Empresa
OXXO VELASQUEZ
Número de operación
01112233`;
  const r = leerCorreoBCP(plano);
  assert.ok(r.ok, !r.ok ? r.motivo : "");
  assert.equal(r.datos.origen.digitos, "4821");
  assert.equal(r.datos.contraparte, "OXXO VELASQUEZ");
});

test("consumo con tarjeta de crédito", () => {
  const r = leerCorreoBCP(
    htmlATexto(
      correo(
        "Realizaste un consumo de <b>S/ 32.90</b> con tu <b>Tarjeta de Cr&eacute;dito BCP</b> en <b>EBN*SPOTIFY</b>.",
        [
          ["Monto", ""],
          ["Total del consumo", "S/ 32.90"],
          ["Datos de la operaci&oacute;n", ""],
          ["Operaci&oacute;n realizada", "Consumo Tarjeta de Cr&eacute;dito"],
          ["Fecha y hora", "16 de diciembre de 2026 - 10:26 AM"],
          ["N&uacute;mero de Tarjeta de Cr&eacute;dito", "************1234"],
          ["Empresa", "EBN*SPOTIFY"],
          ["N&uacute;mero de operaci&oacute;n", "0000123456"],
        ],
      ),
    ),
  );
  assert.ok(r.ok, !r.ok ? r.motivo : "");
  assert.equal(r.datos.formato, "consumo_credito");
  assert.equal(r.datos.monto, 32.9);
  assert.equal(r.datos.moneda, "PEN");
  assert.equal(r.datos.fecha, "2026-12-16T10:26:00-05:00");
  assert.deepEqual(r.datos.origen, { tipo: "tarjeta_credito", digitos: "1234", nombre: null, moneda: null });
  assert.equal(r.datos.contraparte, "EBN*SPOTIFY");
  assert.equal(r.datos.numeroOperacion, "0000123456");
});

test("formato desconocido no inventa datos", () => {
  const r = leerCorreoBCP(
    htmlATexto(
      correo("Recibiste un abono", [
        ["Operaci&oacute;n realizada", "Abono por Planilla"],
        ["Monto", "S/ 3,500.00"],
      ]),
    ),
  );
  assert.equal(r.ok, false);
  assert.match(!r.ok ? r.motivo : "", /no reconocido/);
});

test("montos y fechas", () => {
  assert.deepEqual(leerMonto("S/ 1,234.50"), { monto: 1234.5, moneda: "PEN" });
  assert.deepEqual(leerMonto("US$ 20.00"), { monto: 20, moneda: "USD" });
  assert.equal(leerMonto("S/ 0.00"), null);
  assert.equal(leerFecha("1 de enero de 2027 - 12:05 AM"), "2027-01-01T00:05:00-05:00");
  assert.equal(leerFecha("1 de enero de 2027 - 12:05 PM"), "2027-01-01T12:05:00-05:00");
  assert.equal(leerFecha("30 de setiembre de 2027 - 09:00 a. m."), "2027-09-30T09:00:00-05:00");
});

test("operaciones anteriores a la creación de la cuenta no se registran", async () => {
  const { anteriorAlSaldoInicial } = await import("./saldo-inicial.ts");
  const ctx = {
    cuentas: [
      { id: 1, nombre: "Soles", creado_en: "2026-12-13T20:10:00+00:00" },
      { id: 2, nombre: "Dólares", creado_en: "2026-12-01T00:00:00+00:00" },
    ],
  };
  const antes = { cuentaId: 1, destinoId: null, fecha: "2026-12-12T14:33:00-05:00" };
  const despues = { cuentaId: 1, destinoId: null, fecha: "2026-12-13T16:00:00-05:00" };
  assert.match(anteriorAlSaldoInicial(antes, ctx) ?? "", /Soles/);
  assert.equal(anteriorAlSaldoInicial(despues, ctx), null);
  // En una transferencia basta con que una de las dos cuentas sea posterior.
  assert.match(anteriorAlSaldoInicial({ cuentaId: 2, destinoId: 1, fecha: antes.fecha }, ctx) ?? "", /Soles/);
});

test("casas de cambio por nombre del destinatario", async () => {
  const { casaDeCambio } = await import("./casas-cambio.ts");
  assert.equal(casaDeCambio("Kambista S."), "Kambista");
  assert.equal(casaDeCambio("KAMBISTA SAC"), "Kambista");
  assert.equal(casaDeCambio("Perez Rojas Ana M."), null);
  assert.equal(casaDeCambio(null), null);
});

test("monto de un correo de formato desconocido", () => {
  const pago =
    "Hola CLIENTE, ¡Tu operación se realizó con éxito! Operación realizada: Pago de servicios " +
    "Número de operación: 04358174 Empresa: LUZ DEL SUR SAA Cuenta de origen: Tarjeta de crédito **** 1234 " +
    "Monto total: S/ 445.10 Importe: S/ 445.10 Cargo fijo: S/ 0.00";
  assert.deepEqual(montoProbable(pago), { monto: 445.1, moneda: "PEN" });

  const sinEtiqueta = "Recibiste un abono de US$ 1,250.00 en tu cuenta. El BCP nunca te pedirá S/ 5.00";
  assert.deepEqual(montoProbable(sinEtiqueta), { monto: 1250, moneda: "USD" });
});

test("los avisos de contacto favorito no tienen monto ni son movimientos", () => {
  const favorito =
    'Hola Cliente, Tu contacto favorito "Ana" fue creado correctamente. Detalle de favorito ' +
    "Fecha y hora 21 de Diciembre de 2026 - 01:44 PM Operación Transferencia Terceros BCP " +
    "Titular Perez Ana Cuenta **** 0000 El BCP nunca te solicitará datos confidenciales";
  assert.equal(montoProbable(favorito), null);
  assert.equal(esAvisoSinMovimiento(favorito), true);
  assert.equal(esAvisoSinMovimiento("Operación realizada Consumo Tarjeta de Débito"), false);
});

/** Texto del correo "Constancia de pago de servicio" (datos del cliente inventados). */
const PAGO_SERVICIO =
  "Hola CLIENTE EJEMPLO, ¡Tu operación se realizó con éxito! Operación realizada: Pago de servicios " +
  "Número de operación: 04350000 Fecha y hora: Lunes, 07 Diciembre 2026 - 03:57 P. M. " +
  "Empresa: LUZ DEL SUR SAA Servicio: LUZ DEL SUR Titular del servicio: PEREZ ROJAS ANA " +
  "Código de usuario: 123456 Cuenta de origen: Tarjeta de crédito **** 1234 CLIENTE EJEMPLO " +
  "Monto total: S/ 445.10 Nº 1 Doc. pago: 000000000000000000000001234567 Vencimiento: 12/12/2026 " +
  "Importe: S/ 445.10 Cargo fijo: S/ 0.00 Mora: S/ 0.00 Si deseas verificar la operación, puedes " +
  "hacerlo en nuestra Banca por Internet.";

test("pago de servicio con tarjeta de crédito", () => {
  const r = leerCorreoBCP(PAGO_SERVICIO);
  assert.ok(r.ok, !r.ok ? r.motivo : "");
  assert.deepEqual(r.datos, {
    formato: "pago_servicio",
    operacion: "Pago de servicios",
    monto: 445.1,
    moneda: "PEN",
    fecha: "2026-12-07T15:57:00-05:00",
    numeroOperacion: "04350000",
    origen: { tipo: "tarjeta_credito", digitos: "1234", nombre: null, moneda: null },
    destino: null,
    contraparte: "LUZ DEL SUR",
  });
});

test("pago de servicio desde una cuenta", () => {
  const r = leerCorreoBCP(
    PAGO_SERVICIO.replace("Tarjeta de crédito **** 1234", "Cuenta de Ahorro Soles **** 7310 Moneda Soles"),
  );
  assert.ok(r.ok, !r.ok ? r.motivo : "");
  assert.deepEqual(r.datos.origen, { tipo: "cuenta", digitos: "7310", nombre: null, moneda: "PEN" });
});

test("la solicitud de estado de cuenta es un aviso sin movimiento", () => {
  assert.ok(
    esAvisoSinMovimiento(
      "Hola CLIENTE, Solicitaste el Estado de Cuenta de tu Tarjeta Visa. A continuación, te brindamos los detalles",
    ),
  );
});

/** "Constancia de Pago de Tarjeta de Crédito Propia" (datos inventados). */
function pagoTarjeta(simbolo: string, monto: string, cuenta: string, moneda: string) {
  return (
    `Hola Cliente, Realizaste un pago a tu tarjeta de ${simbolo} ${monto} desde tu Cuenta digital . ` +
    `A continuación, te enviamos los datos de tu operación. Montos Monto pagado ${simbolo} ${monto} ` +
    "Datos de la operación Operación realizada Pago de tarjeta propia BCP " +
    "Fecha y hora 31 de Diciembre de 2026 - 04:33 PM Pagado a VISA Platinum **** 1234 " +
    `Tipo de pago Pago total Desde Cuenta digital **** ${cuenta} Moneda ${moneda} ` +
    "Canal Banca Móvil BCP Número de operación 01234567 ¿No reconoces esta operación? " +
    "Comunícate inmediatamente con nosotros. Juntos somos más seguros El BCP nunca te solicitará datos"
  );
}

test("pago de tarjeta de crédito en soles", () => {
  const r = leerCorreoBCP(pagoTarjeta("S/", "2643.02", "7310", "Soles"));
  assert.ok(r.ok, !r.ok ? r.motivo : "");
  assert.deepEqual(r.datos, {
    formato: "pago_tarjeta",
    operacion: "Pago de tarjeta propia BCP",
    monto: 2643.02,
    moneda: "PEN",
    fecha: "2026-12-31T16:33:00-05:00",
    numeroOperacion: "01234567",
    origen: { tipo: "cuenta", digitos: "7310", nombre: "Cuenta digital", moneda: "PEN" },
    destino: { tipo: "tarjeta_credito", digitos: "1234", nombre: "VISA Platinum", moneda: null },
    contraparte: null,
  });
});

test("pago de tarjeta de crédito en dólares", () => {
  const r = leerCorreoBCP(pagoTarjeta("$", "8.29", "8508", "Dólares"));
  assert.ok(r.ok, !r.ok ? r.motivo : "");
  assert.equal(r.datos.moneda, "USD");
  assert.equal(r.datos.monto, 8.29);
  assert.deepEqual(r.datos.origen, { tipo: "cuenta", digitos: "8508", nombre: "Cuenta digital", moneda: "USD" });
});

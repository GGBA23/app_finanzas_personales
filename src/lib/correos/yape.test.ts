import { test } from "node:test";
import assert from "node:assert/strict";
import { htmlATexto } from "./parser.ts";
import { leerCorreoYape } from "./yape.ts";

/** Estructura del correo de Yape (datos inventados). */
function correo(filas: [string, string][], monto = "18.20") {
  const cuerpo = filas
    .map(([e, v]) => `<tr><td align="right"><b>${e}</b></td><td>${v}</td></tr>`)
    .join("\n");
  return `<html><body><table>
    <tr><td><img alt="yape"></td></tr>
    <tr><td>&iexcl;Hola, Cliente Ejem*!</td></tr>
    <tr><td><h1>&iexcl;Acabas de yapear exitosamente!</h1></td></tr>
    <tr><td>Monto de yapeo*</td></tr>
    <tr><td><span>S/</span> <span style="font-size:32px">${monto}</span></td></tr>
    ${cuerpo}
    <tr><td>*Por tu seguridad, te notificaremos por cada yapeo que realices.</td></tr>
    <tr><td>CAMBIA D&Oacute;LARES O SOLES EN YAPE</td></tr>
    </table></body></html>`;
}

const FILAS: [string, string][] = [
  ["Yapero", "Cliente Ejem*"],
  ["Tu n&uacute;mero de celular", "XXXXXXXXX123"],
  ["Fecha y Hora de la operaci&oacute;n", "15 diciembre 2026 - 10:45 a. m."],
  ["Celular del Beneficiario", "XXXXXXXXX456"],
  ["Nombre del Beneficiario", "Ana Per*"],
  ["N&deg; de operaci&oacute;n", "12345678"],
];

test("yapeo enviado", () => {
  const r = leerCorreoYape(htmlATexto(correo(FILAS)));
  assert.ok(r.ok, !r.ok ? r.motivo : "");
  assert.deepEqual(r.datos, {
    formato: "yapeo",
    operacion: "Yapeo",
    monto: 18.2,
    moneda: "PEN",
    fecha: "2026-12-15T10:45:00-05:00",
    numeroOperacion: "12345678",
    origen: { tipo: "yape", digitos: "123", nombre: null, moneda: null },
    destino: null,
    contraparte: "Ana Per",
  });
});

test("yapeo de la tarde con miles", () => {
  const filas = FILAS.map(([e, v]): [string, string] =>
    e.startsWith("Fecha") ? [e, "3 enero 2027 - 12:05 p. m."] : [e, v],
  );
  const r = leerCorreoYape(htmlATexto(correo(filas, "1,250.00")));
  assert.ok(r.ok);
  assert.equal(r.datos.monto, 1250);
  assert.equal(r.datos.fecha, "2027-01-03T12:05:00-05:00");
});

test("otros correos de Yape no son yapeos", () => {
  const r = leerCorreoYape("Cambia dólares o soles en Yape las 24 horas del día");
  assert.equal(r.ok, false);
});

/** "Tu yapeo de servicio ha sido confirmado" (datos inventados). */
function correoServicio() {
  const filas: [string, string][] = [
    ["Yapero(a)", "CLIENTE EJEMPLO"],
    ["N&uacute;mero de celular", "*** *** 123"],
    ["Fecha y hora", "27 Dic, 2026 - 10:00 am"],
    ["N&ordm; de operaci&oacute;n Yape", "01234567"],
  ];
  const servicio: [string, string][] = [
    ["Empresa", "Metropolitano y Corredores"],
    ["Servicio", "Recarga de Tarjetas"],
    ["C&oacute;digo de usuario", "1234567890"],
    ["Titular del servicio", "Tarj. General Anonimo"],
  ];
  const tabla = (f: [string, string][]) =>
    f.map(([e, v]) => `<tr><td>${e}</td><td><b>${v}</b></td></tr>`).join("\n");
  return `<html><body><table>
    <tr><td>Hola, CLIENTE</td></tr>
    <tr><td><h1>&iexcl;Tu pago fue realizado!</h1></td></tr>
    <tr><td>Te recordamos los principales datos:</td></tr>
    <tr><td>Monto pagado</td></tr>
    <tr><td><span>S/</span> <span>15.00</span></td></tr>
    ${tabla(filas)}
    <tr><td>Detalle del servicio</td></tr>
    ${tabla(servicio)}
    <tr><td>ID DE VENTA: 000000000000000000001</td></tr>
    </table></body></html>`;
}

test("pago de servicio con Yape", () => {
  const r = leerCorreoYape(htmlATexto(correoServicio()));
  assert.ok(r.ok, !r.ok ? r.motivo : "");
  assert.deepEqual(r.datos, {
    formato: "pago_servicio",
    operacion: "Pago de servicio: Recarga de Tarjetas",
    monto: 15,
    moneda: "PEN",
    fecha: "2026-12-27T10:00:00-05:00",
    numeroOperacion: "01234567",
    origen: { tipo: "yape", digitos: "123", nombre: null, moneda: null },
    destino: null,
    contraparte: "Metropolitano y Corredores",
  });
});

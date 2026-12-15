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

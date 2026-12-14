import { test } from "node:test";
import assert from "node:assert/strict";
import { leerBoletaKambista, recibidoSegunBoleta } from "./boleta-cambio.ts";

/** Texto como sale del PDF de la boleta (datos del cliente inventados). */
function boleta(descripcion: string, total: string, moneda = "SOLES") {
  return `KAMBISTA S.A.C.
www.kambista.com
RUC 20601708141
BOLETA DE VENTA
ELECTRÓNICA
B003-1234567
DATOS DEL CLIENTE
DNI : 00000000
DENOMINACIÓN : CLIENTE EJEMPLO
DIRECCIÓN :
FECHA EMISIÓN : 14/12/2026
FECHA DE VENC. : 14/12/2026
MONEDA : ${moneda}
CANT. UM CÓD. DESCRIPCIÓN V/U P/U IMPORTE
1 M4 abcdwxyz ${descripcion} ${total} ${total} ${total}
TOTAL ${moneda === "SOLES" ? "S/" : "$"} ${total}
OBSERVACIONES : Se emite la boleta de la operación: abcdwxyz
Emitido desde www.nubefact.com`;
}

test("boleta de Kambista: venta de dólares", () => {
  const r = leerBoletaKambista(boleta("CAMBIO DE USD 29 A PEN, TIPO DE CAMBIO: 3.455", "100.20"));
  assert.ok(r.ok);
  assert.deepEqual(r.datos, {
    formato: "boleta_cambio",
    casa: "Kambista",
    operacion: "abcdwxyz",
    fecha: "2026-12-14",
    desde: "USD",
    hacia: "PEN",
    montoDescrito: 29,
    monedaDescrita: "USD",
    tipoCambio: 3.455,
    total: 100.2,
    monedaTotal: "PEN",
  });

  const envio = { monto: 29, moneda: "USD", fecha: "2026-12-14T10:09:00-05:00" };
  assert.equal(recibidoSegunBoleta(envio, r.datos), 100.2);
  // Otro monto, otra moneda o fechas lejanas: no es la misma operación.
  assert.equal(recibidoSegunBoleta({ ...envio, monto: 30 }, r.datos), null);
  assert.equal(recibidoSegunBoleta({ ...envio, moneda: "PEN" }, r.datos), null);
  assert.equal(recibidoSegunBoleta({ ...envio, fecha: "2026-12-01T10:00:00-05:00" }, r.datos), null);
});

test("boleta de Kambista: compra de dólares", () => {
  const r = leerBoletaKambista(
    boleta("CAMBIO DE PEN 1,441.78 A USD, TIPO DE CAMBIO: 3.491", "1,441.78"),
  );
  assert.ok(r.ok);
  const envio = { monto: 1441.78, moneda: "PEN", fecha: "2026-12-15T09:00:00-05:00" };
  assert.equal(recibidoSegunBoleta(envio, r.datos), 413);
});

test("un PDF que no es una boleta de cambio no se lee", () => {
  assert.equal(leerBoletaKambista("Estado de cuenta BCP").ok, false);
  assert.equal(leerBoletaKambista(boleta("SERVICIO VARIOS", "10.00")).ok, false);
});

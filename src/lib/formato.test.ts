import { test } from "node:test";
import assert from "node:assert/strict";
import { fechaCorta, instanteLima, limiteDelDia, paraInputDateTime } from "./formato.ts";

test("un movimiento de las 7 p. m. en Lima es de ese día, aunque en UTC ya sea el siguiente", () => {
  assert.equal(fechaCorta("2026-12-20T19:00:00-05:00"), fechaCorta("2026-12-20T12:00:00-05:00"));
  assert.match(fechaCorta("2026-12-21T00:00:00Z"), /20/);
});

test("la hora escrita en el formulario es hora de Lima", () => {
  assert.equal(instanteLima("2026-12-20T19:05").toISOString(), "2026-12-21T00:05:00.000Z");
  assert.equal(paraInputDateTime(new Date("2026-12-21T00:05:00Z")), "2026-12-20T19:05");
});

test("filtro por día cubre el día completo en Lima", () => {
  assert.equal(limiteDelDia("2026-12-20", "inicio").toISOString(), "2026-12-20T05:00:00.000Z");
  assert.equal(limiteDelDia("2026-12-20", "fin").toISOString(), "2026-12-21T04:59:59.999Z");
});

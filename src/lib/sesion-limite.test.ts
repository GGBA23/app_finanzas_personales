import { test } from "node:test";
import assert from "node:assert/strict";
import { motivoCierre } from "./sesion-limite.ts";

const MIN = 60 * 1000;
const HORA = 60 * MIN;
const ahora = Date.UTC(2026, 11, 14, 15, 0);

test("sesión activa hace poco sigue abierta", () => {
  assert.equal(
    motivoCierre({ ahora, ultimaActividad: ahora - 29 * MIN, inicioSesion: ahora - 2 * HORA }),
    null,
  );
});

test("más de 30 minutos sin actividad la cierra", () => {
  assert.equal(
    motivoCierre({ ahora, ultimaActividad: ahora - 31 * MIN, inicioSesion: ahora - 2 * HORA }),
    "inactividad",
  );
});

test("más de 12 horas desde el inicio la cierra aunque haya actividad", () => {
  assert.equal(
    motivoCierre({ ahora, ultimaActividad: ahora - MIN, inicioSesion: ahora - 12 * HORA - MIN }),
    "maximo",
  );
});

test("un inicio de sesión reciente gana a una cookie vieja", () => {
  assert.equal(
    motivoCierre({ ahora, ultimaActividad: ahora - 5 * HORA, inicioSesion: ahora - MIN }),
    null,
  );
});

test("sin cookie cuenta desde el inicio de sesión", () => {
  assert.equal(
    motivoCierre({ ahora, ultimaActividad: null, inicioSesion: ahora - HORA }),
    "inactividad",
  );
  assert.equal(motivoCierre({ ahora, ultimaActividad: null, inicioSesion: null }), null);
});

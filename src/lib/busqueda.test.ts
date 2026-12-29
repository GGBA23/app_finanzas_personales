import { test } from "node:test";
import assert from "node:assert/strict";
import { patronBusqueda } from "./busqueda.ts";

const encuentra = (buscado: string, nombre: string) =>
  new RegExp(patronBusqueda(buscado)!, "i").test(nombre);

test("busca una parte del nombre, sin importar mayúsculas ni tildes", () => {
  assert.ok(encuentra("oxxo", "OXXO VELASQUEZ"));
  assert.ok(encuentra("panaderia", "Panadería San Jorge"));
  assert.ok(encuentra("Panadería", "PANADERIA SAN JORGE"));
  assert.ok(encuentra("  leche   de ", "Leche de tigre"));
  assert.ok(!encuentra("oxxo", "TAMBO"));
});

test("los signos no se interpretan como sintaxis", () => {
  assert.ok(encuentra("google*one", "Google GOOGLE*ONE 15A"));
  assert.ok(!encuentra("a|b", "a"));
  assert.match(patronBusqueda('x"),(y\\')!, /^[^"\\()|*]*$/);
});

test("sin letras ni números no hay búsqueda", () => {
  assert.equal(patronBusqueda("   "), null);
  assert.equal(patronBusqueda("***"), null);
});

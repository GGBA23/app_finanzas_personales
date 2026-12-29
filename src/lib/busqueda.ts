const VARIANTES: Record<string, string> = {
  a: "[aáàä]",
  e: "[eéèë]",
  i: "[iíìï]",
  o: "[oóòö]",
  u: "[uúùü]",
  n: "[nñ]",
};

/**
 * Texto buscado → expresión regular de Postgres que ignora tildes. Los signos
 * valen por cualquier carácter, así nada de lo escrito se interpreta como
 * sintaxis: "GOOGLE*ONE" encuentra ese comercio. Null si no hay letras ni números.
 */
export function patronBusqueda(texto: string): string | null {
  const limpio = texto
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, 60);
  if (!/[\p{L}\p{N}]/u.test(limpio)) return null;
  return [...limpio].map((c) => VARIANTES[c] ?? (/[\p{L}\p{N} ]/u.test(c) ? c : ".")).join("");
}

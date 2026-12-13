import { normalizar } from "./parser.ts";

/**
 * Casas de cambio digitales: el BCP avisa el envío como "transferencia a terceros",
 * pero para tus finanzas es un cambio de moneda entre tus propias cuentas
 * (sale en una moneda y vuelve en la otra, sin correo del lado que entra).
 */
const CASAS_DE_CAMBIO = ["Kambista", "Rextie", "Tkambio", "Instakash"];

/** Devuelve el nombre de la casa de cambio si el destinatario es una. */
export function casaDeCambio(contraparte: string | null): string | null {
  if (!contraparte) return null;
  const texto = normalizar(contraparte);
  return CASAS_DE_CAMBIO.find((c) => texto.startsWith(normalizar(c))) ?? null;
}

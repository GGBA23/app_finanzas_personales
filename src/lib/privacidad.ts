import { cookies } from "next/headers";

export const COOKIE_SALDOS = "ocultar_saldos";

/** Preferencia del usuario de ocultar los saldos (se guarda en una cookie del navegador). */
export async function saldosOcultos() {
  return (await cookies()).get(COOKIE_SALDOS)?.value === "1";
}

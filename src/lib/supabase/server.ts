import { cache } from "react";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

/**
 * Cliente de Supabase para Server Components y Server Actions.
 * En Next 16 `cookies()` es async, por eso esta función lo es.
 *
 * Uno solo por petición (`cache`): el layout y la página hacen varias consultas
 * en paralelo y, con un cliente por consulta, cada uno intentaba renovar la
 * sesión vencida a la vez con el mismo refresh token.
 */
/**
 * Cuando el proxy acaba de renovar la sesión, la base a veces rechaza el token
 * recién emitido con "JWT issued at future" (PGRST303): su reloj va hasta un
 * segundo atrás del que firmó el token. Pasa al volver a la app tras más de una
 * hora (el token venció). Basta esperar un momento y repetir la consulta.
 */
async function fetchConReintento(input: RequestInfo | URL, init?: RequestInit) {
  for (let intento = 0; ; intento++) {
    const res = await fetch(input, init);
    if (res.status !== 401 || intento >= 2) return res;
    const cuerpo = await res.clone().text();
    if (!/issued at future/i.test(cuerpo)) return res;
    await new Promise((r) => setTimeout(r, 1000 * (intento + 1)));
  }
}

export const createClient = cache(async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      global: { fetch: fetchConReintento },
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Llamado desde un Server Component: el refresh de sesión lo hace
            // el proxy (src/proxy.ts), así que se puede ignorar.
          }
        },
      },
    },
  );
});

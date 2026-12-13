import { createClient } from "@supabase/supabase-js";

/**
 * Cliente con la secret key: salta RLS. SOLO para el endpoint de ingesta,
 * que recibe correos sin sesión de usuario. Nunca importarlo desde un
 * componente de cliente (la variable no es NEXT_PUBLIC_, no llega al
 * navegador, pero igual: solo servidor).
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secreta = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secreta) {
    throw new Error("Falta SUPABASE_SECRET_KEY en las variables de entorno.");
  }
  return createClient(url, secreta, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

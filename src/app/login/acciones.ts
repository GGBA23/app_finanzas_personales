"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type EstadoLogin = { error: string | null };

export async function iniciarSesion(
  _estadoPrevio: EstadoLogin,
  formData: FormData,
): Promise<EstadoLogin> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const destino = String(formData.get("redirect") ?? "/") || "/";

  if (!email || !password) {
    return { error: "Ingresa tu correo y contraseña." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    const mensajes: Record<string, string> = {
      "Invalid login credentials": "Correo o contraseña incorrectos.",
      "Email not confirmed":
        "El correo aún no está confirmado. Confírmalo en Supabase → Authentication → Users.",
    };
    const mensaje = mensajes[error.message] ?? error.message;
    return { error: mensaje };
  }

  // Solo rutas internas, para no redirigir fuera del sitio.
  redirect(destino.startsWith("/") ? destino : "/");
}

export async function cerrarSesion() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { contarPendientes } from "@/lib/datos";
import { cerrarSesion } from "@/app/login/acciones";
import { NavInferior, NavLateral } from "@/components/navegacion";
import { IconoMas, IconoSalir } from "@/components/iconos";
import { Logo } from "@/components/logo";
import { VigilanteSesion } from "@/components/vigilante-sesion";

export default async function LayoutApp({ children }: LayoutProps<"/">) {
  const supabase = await createClient();
  const [
    {
      data: { user },
    },
    pendientes,
  ] = await Promise.all([supabase.auth.getUser(), contarPendientes()]);

  return (
    <div className="md:flex md:min-h-dvh">
      <VigilanteSesion />
      {/* Sidebar — solo desktop */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col px-4 py-6 md:flex">
        <Link href="/" className="mb-8 flex items-center gap-3 px-2">
          <Logo />
          <span className="text-lg font-extrabold tracking-tight">Finanzas</span>
        </Link>

        <NavLateral pendientes={pendientes} />

        <Link
          href="/transacciones/nueva"
          className="btn-acento mt-6 w-full text-sm"
        >
          <IconoMas className="h-4 w-4" />
          Registrar
        </Link>

        <div className="mt-auto border-t border-borde pt-4">
          <p className="truncate px-2 text-xs text-tenue">{user?.email}</p>
          <form action={cerrarSesion}>
            <button type="submit" className="btn-fantasma mt-1 w-full justify-start">
              <IconoSalir className="h-4 w-4" />
              Cerrar sesión
            </button>
          </form>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Barra superior — solo mobile */}
        <header className="flex items-center justify-between px-5 py-4 md:hidden">
          <Link href="/" className="flex items-center gap-2.5">
            <Logo className="h-7 w-7" />
            <span className="text-base font-extrabold tracking-tight">Finanzas</span>
          </Link>
          <form action={cerrarSesion}>
            <button
              type="submit"
              aria-label="Cerrar sesión"
              className="rounded-lg p-2 text-suave active:bg-marino/5"
            >
              <IconoSalir />
            </button>
          </form>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-2 pb-28 md:px-8 md:py-8">
          {children}
        </main>
      </div>

      <NavInferior pendientes={pendientes} />
    </div>
  );
}

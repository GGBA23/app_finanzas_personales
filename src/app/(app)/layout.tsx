import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { contarPendientes } from "@/lib/datos";
import { cerrarSesion } from "@/app/login/acciones";
import { NavInferior, NavLateral } from "@/components/navegacion";
import { IconoMas, IconoSalir } from "@/components/iconos";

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
      {/* Sidebar — solo desktop */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-white/8 bg-tinta-950/60 px-4 py-6 md:flex">
        <Link href="/" className="mb-8 flex items-center gap-3 px-2">
          <span className="h-8 w-8 rounded-lg border border-ambar-500/40 bg-ambar-500/10" />
          <span className="font-display text-lg font-semibold">Finanzas</span>
        </Link>

        <NavLateral pendientes={pendientes} />

        <Link
          href="/transacciones/nueva"
          className="btn-primario mt-6 w-full text-sm"
        >
          <IconoMas className="h-4 w-4" />
          Registrar
        </Link>

        <div className="mt-auto border-t border-white/8 pt-4">
          <p className="truncate px-2 text-xs text-niebla-700">{user?.email}</p>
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
        <header className="flex items-center justify-between border-b border-white/8 px-5 py-4 md:hidden">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="h-7 w-7 rounded-lg border border-ambar-500/40 bg-ambar-500/10" />
            <span className="font-display text-base font-semibold">Finanzas</span>
          </Link>
          <form action={cerrarSesion}>
            <button
              type="submit"
              aria-label="Cerrar sesión"
              className="rounded-lg p-2 text-niebla-500 active:bg-white/5"
            >
              <IconoSalir />
            </button>
          </form>
        </header>

        <main className="mx-auto w-full max-w-4xl flex-1 px-5 pt-6 pb-28 md:px-8 md:py-10">
          {children}
        </main>
      </div>

      <NavInferior pendientes={pendientes} />
    </div>
  );
}

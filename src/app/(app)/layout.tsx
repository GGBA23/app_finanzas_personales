import { cookies } from "next/headers";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { contarPendientes } from "@/lib/datos";
import { COOKIE_BARRA } from "@/lib/preferencias";
import { cerrarSesion } from "@/app/login/acciones";
import { BarraLateral } from "@/components/barra-lateral";
import { NavInferior } from "@/components/navegacion";
import { IconoSalir } from "@/components/iconos";
import { Logo } from "@/components/logo";
import { VigilanteSesion } from "@/components/vigilante-sesion";

export default async function LayoutApp({ children }: LayoutProps<"/">) {
  const supabase = await createClient();
  const [
    {
      data: { user },
    },
    pendientes,
    galletas,
  ] = await Promise.all([
    supabase.auth.getUser(),
    contarPendientes(),
    cookies(),
  ]);

  return (
    <div className="md:flex md:min-h-dvh">
      <VigilanteSesion />
      {/* Sidebar — solo desktop */}
      <BarraLateral
        pendientes={pendientes}
        correo={user?.email}
        contraidaInicial={galletas.get(COOKIE_BARRA)?.value === "1"}
      />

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

        {/* Las páginas marcadas con data-ancho (Resumen) usan todo el ancho de la pantalla */}
        <main className="mx-auto w-full max-w-5xl flex-1 has-data-ancho:max-w-[120rem] px-4 pt-2 pb-28 md:px-8 md:py-8">
          {children}
        </main>
      </div>

      <NavInferior pendientes={pendientes} />
    </div>
  );
}

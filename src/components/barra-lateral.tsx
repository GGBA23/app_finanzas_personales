"use client";

import { useState } from "react";
import Link from "next/link";
import { cerrarSesion } from "@/app/login/acciones";
import { COOKIE_BARRA } from "@/lib/preferencias";
import { IconoMas, IconoPanel, IconoSalir } from "./iconos";
import { Logo } from "./logo";
import { Globo, NavLateral, Rotulo } from "./navegacion";

const UN_ANIO = 60 * 60 * 24 * 365;

/** Sidebar de escritorio. Contraída queda solo con los íconos. */
export function BarraLateral({
  pendientes,
  correo,
  contraidaInicial,
}: {
  pendientes: number;
  correo?: string;
  contraidaInicial: boolean;
}) {
  const [contraida, setContraida] = useState(contraidaInicial);

  const accion = contraida ? "Expandir menú" : "Contraer menú";

  const alternar = () => {
    const nueva = !contraida;
    setContraida(nueva);
    // En cookie y no en localStorage: así el servidor ya la pinta con su ancho.
    document.cookie = `${COOKIE_BARRA}=${nueva ? "1" : "0"}; path=/; max-age=${UN_ANIO}; samesite=lax`;
  };

  return (
    <aside
      data-contraida={contraida || undefined}
      className="group/barra sticky top-0 z-30 hidden h-dvh w-64 shrink-0 flex-col px-4 py-6 shadow-[1px_0_0] shadow-marino/10 transition-[width] duration-300 ease-out data-contraida:w-20 motion-reduce:transition-none md:flex"
    >
      {/* Contraída, el botón baja debajo del logo y el margen le hace lugar. */}
      <div className="relative mb-8 transition-[margin] duration-300 ease-out group-data-contraida/barra:mb-16 motion-reduce:transition-none">
        <Link
          href="/"
          aria-label="Finanzas"
          className="flex items-center gap-3 px-2"
        >
          <Logo />
          <span className="min-w-0 overflow-hidden text-lg font-extrabold tracking-tight whitespace-nowrap transition-opacity duration-200 group-data-contraida/barra:opacity-0">
            Finanzas
          </span>
        </Link>
        <button
          type="button"
          onClick={alternar}
          aria-label={accion}
          title={contraida ? undefined : accion}
          className="group/item absolute -top-1 right-1 flex h-10 w-10 items-center justify-center rounded-full text-suave transition-[top,background-color,color] duration-300 ease-out group-data-contraida/barra:top-11 hover:bg-marino/5 hover:text-marino motion-reduce:transition-none"
        >
          <IconoPanel />
          <Globo>{accion}</Globo>
        </button>
      </div>

      <NavLateral pendientes={pendientes} />

      <Link
        href="/transacciones/nueva"
        className="group/item btn-acento relative mt-6 h-11 w-full justify-start gap-3 px-3.5 py-0 text-sm"
      >
        <IconoMas className="h-5 w-5 shrink-0 transition-transform duration-350 ease-resorte group-hover/item:rotate-90 motion-reduce:transition-none" />
        <Rotulo>Registrar</Rotulo>
      </Link>

      <div className="mt-auto border-t border-borde pt-4">
        <p className="truncate px-3.5 pb-1 text-xs text-tenue transition-opacity duration-200 group-data-contraida/barra:opacity-0">
          {correo}
        </p>
        <form action={cerrarSesion}>
          <button
            type="submit"
            className="group/item btn-fantasma relative h-10 w-full justify-start gap-3 px-3.5"
          >
            <IconoSalir className="h-5 w-5 shrink-0 transition-transform duration-200 group-hover/item:-translate-x-0.5 motion-reduce:transition-none" />
            <Rotulo>Cerrar sesión</Rotulo>
          </button>
        </form>
      </div>
    </aside>
  );
}

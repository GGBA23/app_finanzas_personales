"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  IconoCuentas,
  IconoMas,
  IconoMovimientos,
  IconoResumen,
  IconoRevisar,
} from "./iconos";

const ENLACES = [
  { href: "/", etiqueta: "Resumen", Icono: IconoResumen },
  { href: "/cuentas", etiqueta: "Cuentas", Icono: IconoCuentas },
  { href: "/transacciones", etiqueta: "Movimientos", Icono: IconoMovimientos },
  { href: "/revisar", etiqueta: "Revisar", Icono: IconoRevisar },
] as const;

function Contador({ n }: { n: number }) {
  if (n <= 0) return null;
  return (
    <span className="cifra min-w-5 rounded-full bg-ambar-500 px-1.5 text-center text-[11px] font-bold leading-5 text-tinta-950">
      {n > 99 ? "99+" : n}
    </span>
  );
}

function esActivo(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function NavLateral({ pendientes = 0 }: { pendientes?: number }) {
  const pathname = usePathname();

  return (
    <nav className="space-y-1">
      {ENLACES.map(({ href, etiqueta, Icono }) => {
        const activo = esActivo(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              activo
                ? "bg-white/8 text-niebla-100"
                : "text-niebla-500 hover:bg-white/5 hover:text-niebla-300"
            }`}
          >
            <Icono
              className={`h-5 w-5 ${activo ? "text-ambar-400" : "text-current"}`}
            />
            <span className="flex-1">{etiqueta}</span>
            {href === "/revisar" && <Contador n={pendientes} />}
          </Link>
        );
      })}
    </nav>
  );
}

export function NavInferior({ pendientes = 0 }: { pendientes?: number }) {
  const pathname = usePathname();

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-white/8 bg-tinta-950/90 backdrop-blur-md md:hidden">
      <div className="mx-auto grid max-w-md grid-cols-5 items-end px-2 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
        {ENLACES.slice(0, 2).map(({ href, etiqueta, Icono }) => (
          <ItemInferior
            key={href}
            href={href}
            etiqueta={etiqueta}
            Icono={Icono}
            activo={esActivo(pathname, href)}
          />
        ))}

        <div className="flex justify-center">
          <Link
            href="/transacciones/nueva"
            aria-label="Registrar movimiento"
            className="-mt-6 flex h-13 w-13 items-center justify-center rounded-full bg-ambar-500 text-tinta-950 shadow-lg shadow-ambar-500/25 transition active:bg-ambar-600"
          >
            <IconoMas className="h-6 w-6" />
          </Link>
        </div>

        {ENLACES.slice(2).map(({ href, etiqueta, Icono }) => (
          <ItemInferior
            key={href}
            href={href}
            etiqueta={etiqueta}
            Icono={Icono}
            activo={esActivo(pathname, href)}
            contador={href === "/revisar" ? pendientes : 0}
          />
        ))}
      </div>
    </nav>
  );
}

function ItemInferior({
  href,
  etiqueta,
  Icono,
  activo,
  contador = 0,
}: {
  href: (typeof ENLACES)[number]["href"];
  etiqueta: string;
  Icono: (p: { className?: string }) => React.ReactElement;
  activo: boolean;
  contador?: number;
}) {
  return (
    <Link
      href={href}
      className={`relative flex flex-col items-center gap-1 rounded-lg py-1.5 text-[11px] font-medium transition ${
        activo ? "text-ambar-400" : "text-niebla-500"
      }`}
    >
      <Icono className="h-5.5 w-5.5" />
      {contador > 0 && (
        <span className="absolute top-0 left-1/2 ml-1.5">
          <Contador n={contador} />
        </span>
      )}
      {etiqueta}
    </Link>
  );
}

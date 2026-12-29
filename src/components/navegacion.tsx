"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  IconoCuentas,
  IconoMas,
  IconoMovimientos,
  IconoResumen,
  IconoRevisar,
} from "./iconos";

// `anima` es la clase de globals.css que mueve el ícono al pasar el mouse.
const ENLACES = [
  { href: "/", etiqueta: "Resumen", Icono: IconoResumen, anima: "anima-barras" },
  { href: "/cuentas", etiqueta: "Cuentas", Icono: IconoCuentas, anima: "anima-tarjeta" },
  {
    href: "/transacciones",
    etiqueta: "Movimientos",
    Icono: IconoMovimientos,
    anima: "anima-flechas",
  },
  { href: "/revisar", etiqueta: "Revisar", Icono: IconoRevisar, anima: "anima-bandeja" },
] as const;

function Contador({ n }: { n: number }) {
  const [previo, setPrevio] = useState(n);
  const [llegadas, setLlegadas] = useState(0);
  if (n !== previo) {
    setPrevio(n);
    if (n > previo) setLlegadas(llegadas + 1);
  }

  if (n <= 0) return null;
  return (
    // La key reinicia el rebote cada vez que llega un pendiente nuevo.
    <span
      key={llegadas}
      className={`cifra min-w-5 rounded-full bg-coral px-1.5 text-center text-[11px] font-bold leading-5 text-coral-osc ${
        llegadas > 0 ? "md:motion-safe:animate-rebote" : ""
      }`}
    >
      {n > 99 ? "99+" : n}
    </span>
  );
}

function esActivo(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

/** Globo con el nombre de un ícono; solo aparece con la barra contraída. */
export function Globo({ children }: { children: string }) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute top-1/2 left-full ml-3 hidden -translate-y-1/2 rounded-lg bg-marino px-2.5 py-1.5 text-xs font-medium whitespace-nowrap text-fondo opacity-0 ring-2 ring-fondo transition-opacity group-hover/item:opacity-100 group-focus-visible/item:opacity-100 group-data-contraida/barra:block"
    >
      {children}
    </span>
  );
}

/** Texto de un botón del menú lateral; con la barra contraída pasa a globo. */
export function Rotulo({ children }: { children: string }) {
  return (
    <>
      <span className="min-w-0 flex-1 overflow-hidden text-left whitespace-nowrap transition-opacity duration-200 group-data-contraida/barra:opacity-0">
        {children}
      </span>
      <Globo>{children}</Globo>
    </>
  );
}

export function NavLateral({ pendientes = 0 }: { pendientes?: number }) {
  const pathname = usePathname();

  // La ruta recién cambia cuando el servidor responde; la píldora parte con el
  // clic para que no se sienta demora.
  const [destino, setDestino] = useState<string | null>(null);
  const [rutaPrevia, setRutaPrevia] = useState(pathname);
  if (pathname !== rutaPrevia) {
    setRutaPrevia(pathname);
    setDestino(null);
  }
  const ruta = destino ?? pathname;
  const indice = ENLACES.findIndex(({ href }) => esActivo(ruta, href));

  return (
    <nav className="relative grid auto-rows-[2.5rem] grid-cols-1 gap-1">
      {indice >= 0 && (
        <span
          aria-hidden
          className="absolute inset-x-0 top-0 h-10 rounded-full bg-marino transition-transform duration-420 ease-resorte motion-reduce:transition-none"
          // Alto de la fila (2.5rem) más la separación (0.25rem).
          style={{ transform: `translateY(${indice * 2.75}rem)` }}
        />
      )}
      {ENLACES.map(({ href, etiqueta, Icono, anima }, i) => {
        const activo = i === indice;
        return (
          <Link
            key={href}
            href={href}
            onNavigate={() => setDestino(href === pathname ? null : href)}
            aria-current={esActivo(pathname, href) ? "page" : undefined}
            className={`${anima} group/item relative flex items-center gap-3 rounded-full px-3.5 text-sm font-medium transition-colors duration-200 ${
              activo
                ? "text-fondo"
                : "text-suave hover:bg-marino/5 hover:text-marino"
            }`}
          >
            <Icono
              className={`h-5 w-5 shrink-0 transition-colors duration-200 ${activo ? "text-turquesa" : "text-current"}`}
            />
            <Rotulo>{etiqueta}</Rotulo>
            {href === "/revisar" && (
              <span className="flex group-data-contraida/barra:absolute group-data-contraida/barra:-top-1 group-data-contraida/barra:-right-1">
                <Contador n={pendientes} />
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

export function NavInferior({ pendientes = 0 }: { pendientes?: number }) {
  const pathname = usePathname();

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-borde bg-fondo/90 backdrop-blur-md md:hidden">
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
            className="-mt-6 flex h-13 w-13 items-center justify-center rounded-full bg-turquesa text-marino shadow-lg shadow-turquesa/30 ring-4 ring-fondo transition active:brightness-95"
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
        activo ? "text-marino" : "text-suave"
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

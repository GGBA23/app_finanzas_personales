import Link from "next/link";
import type { Route } from "next";

/**
 * Botón pequeño que lleva a la lista completa: contorno fino que se rellena al
 * pasar el mouse. `claro` es para bloques marino.
 */
export function EnlaceVer({
  href,
  claro = false,
  className = "",
  children,
}: {
  href: Route;
  claro?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={`inline-flex shrink-0 items-center rounded-full border px-4 py-1.5 text-sm font-medium transition duration-250 ease-out active:scale-97 ${
        claro
          ? "border-fondo/25 text-fondo hover:border-fondo hover:bg-fondo hover:text-marino"
          : "border-marino/20 text-marino hover:border-marino hover:bg-marino hover:text-fondo"
      } ${className}`}
    >
      {children}
    </Link>
  );
}

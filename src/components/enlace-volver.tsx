import Link from "next/link";
import type { Route } from "next";
import { IconoVolver } from "./iconos";

/** Flecha para volver a la sección anterior (Cuentas, Movimientos…). */
export function EnlaceVolver({ href, children }: { href: Route; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="-ml-2 inline-flex items-center gap-1.5 rounded-full py-1.5 pr-3 pl-2 text-sm font-medium text-suave transition hover:bg-marino/5 hover:text-marino"
    >
      <IconoVolver className="h-4.5 w-4.5" />
      {children}
    </Link>
  );
}

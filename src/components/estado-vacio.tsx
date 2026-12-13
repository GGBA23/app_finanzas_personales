import Link from "next/link";
import type { Route } from "next";

export function EstadoVacio({
  titulo,
  detalle,
  cta,
}: {
  titulo: string;
  detalle: string;
  cta?: { href: Route; texto: string };
}) {
  return (
    <div className="panel px-6 py-10 text-center">
      <h3 className="text-lg text-niebla-100">{titulo}</h3>
      <p className="mx-auto mt-2 max-w-sm text-sm text-niebla-500">{detalle}</p>
      {cta && (
        <Link href={cta.href} className="btn-secundario mt-5 text-sm">
          {cta.texto}
        </Link>
      )}
    </div>
  );
}

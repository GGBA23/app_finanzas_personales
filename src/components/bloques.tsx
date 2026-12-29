import type { Route } from "next";
import type { Nivel } from "@/lib/metricas";
import { Ayuda } from "./ayuda";
import { EnlaceVer } from "./enlace-ver";

// Piezas de los bloques de métricas: las usan el Resumen y el detalle de cuenta.

/** Bloque de una métrica; `className` fija su lugar en las 12 columnas de pantallas grandes. */
export function Bloque({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <section className={`panel relative col-span-2 flex flex-col p-5 ${className}`}>
      {children}
    </section>
  );
}

/** Título de una métrica con su "?" (si lleva explicación) y, si hay datos suficientes, su nivel. */
export function Titulo({
  texto,
  nivel,
  claro = false,
  children,
}: {
  texto: string;
  nivel?: Nivel | null;
  claro?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-6 items-center justify-between gap-3">
      <div className={`flex min-w-0 items-center gap-2 ${claro ? "text-fondo/70" : "text-suave"}`}>
        <h2 className="truncate text-sm font-semibold">{texto}</h2>
        {children && <Ayuda titulo={texto}>{children}</Ayuda>}
      </div>
      {nivel && <ChipNivel nivel={nivel} />}
    </div>
  );
}

const TONO: Record<Nivel["tono"], string> = {
  bien: "bg-ingreso/12 text-[#14592f]",
  atencion: "bg-arena text-arena-osc",
  critico: "bg-gasto/12 text-[#8f1f27]",
};

function ChipNivel({ nivel }: { nivel: Nivel }) {
  return (
    <span
      className={`saldo inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${TONO[nivel.tono]}`}
    >
      <svg viewBox="0 0 24 24" fill="none" className="h-3.5 w-3.5" aria-hidden>
        <path
          d={nivel.tono === "bien" ? "M5 12.5l4.5 4.5L19 7.5" : "M12 5v8.5M12 18v.5"}
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {nivel.etiqueta}
    </span>
  );
}

export function Cifra({
  negativa = false,
  children,
}: {
  negativa?: boolean;
  children: React.ReactNode;
}) {
  return (
    <p className={`saldo cifra mt-3 text-3xl font-bold ${negativa ? "text-gasto" : "text-marino"}`}>
      {children}
    </p>
  );
}

export function Detalle({
  className = "",
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return <div className={`cifra mt-2 space-y-0.5 text-sm text-suave ${className}`}>{children}</div>;
}

/** Texto del "?": la pregunta que responde la métrica y una explicación corta. */
export function Pregunta({ texto, children }: { texto: string; children: React.ReactNode }) {
  return (
    <>
      <strong className="block font-semibold text-marino">{texto}</strong>
      <span className="mt-1 block">{children}</span>
    </>
  );
}

export function Fila({
  nombre,
  valor,
  esFecha = false,
}: {
  nombre: string;
  valor: string;
  esFecha?: boolean;
}) {
  return (
    <div className="flex flex-1 items-center justify-between gap-3 py-2">
      <dt className="text-suave">{nombre}</dt>
      <dd className={`cifra shrink-0 text-marino ${esFecha ? "" : "saldo"}`}>{valor}</dd>
    </div>
  );
}

export function EncabezadoBloque({
  titulo,
  href,
  enlace,
}: {
  titulo: string;
  href: Route;
  enlace: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-3 pl-5 pr-4">
      <h2 className="text-sm font-semibold text-suave">{titulo}</h2>
      <EnlaceVer href={href}>{enlace}</EnlaceVer>
    </div>
  );
}

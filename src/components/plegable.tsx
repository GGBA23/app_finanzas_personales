/** Bloque que se abre y se cierra al tocar su título (ver .plegable en globals.css). */
export function Plegable({
  titulo,
  extra,
  abierto = false,
  className = "",
  children,
}: {
  titulo: React.ReactNode;
  /** Dato corto a la derecha del título, visible también con el bloque cerrado. */
  extra?: React.ReactNode;
  abierto?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <details
      open={abierto}
      className={`plegable group/plegable panel overflow-hidden ${className}`}
    >
      <summary className="flex cursor-pointer list-none items-center gap-3 px-5 py-4 transition hover:bg-marino/[0.03] [&::-webkit-details-marker]:hidden">
        <div className="min-w-0 flex-1">{titulo}</div>
        {extra && <span className="cifra min-w-0 truncate text-sm text-marino">{extra}</span>}
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="h-5 w-5 shrink-0 text-suave transition-transform duration-300 ease-out group-open/plegable:rotate-180"
          aria-hidden
        >
          <path
            d="M6 9.5l6 6 6-6"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </summary>
      {children}
    </details>
  );
}

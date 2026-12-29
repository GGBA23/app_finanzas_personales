/** Bloque gris que late mientras llega el contenido real. */
export function Silueta({
  className,
  radio = "rounded-lg",
  sobreMarino = false,
}: {
  className: string;
  radio?: "rounded-lg" | "rounded-xl" | "rounded-full";
  sobreMarino?: boolean;
}) {
  return (
    <span
      aria-hidden
      className={`block animate-pulse ${
        sobreMarino ? "bg-fondo/15" : "bg-marino/10"
      } ${radio} ${className}`}
    />
  );
}

/** Envuelve la silueta de una página y avisa a los lectores de pantalla. */
export function Cargando({ children }: { children: React.ReactNode }) {
  return (
    <div role="status">
      <span className="sr-only">Cargando…</span>
      {children}
    </div>
  );
}

const ANCHOS = ["w-32", "w-20", "w-40", "w-24", "w-36", "w-28"];

/** Lista de movimientos: una línea por fila, como FilaTransaccion y FilaCompacta. */
export function SiluetaMovimientos({ filas }: { filas: number }) {
  return (
    <div className="divide-y divide-fondo">
      {Array.from({ length: filas }, (_, i) => (
        <div key={i} className="flex items-center justify-between gap-3 px-5 py-3">
          <Silueta className={`h-4 ${ANCHOS[i % ANCHOS.length]}`} />
          <Silueta className="h-4 w-20 shrink-0" />
        </div>
      ))}
    </div>
  );
}

/** Formulario: un panel con campos y los dos botones del pie. */
export function SiluetaFormulario({ campos }: { campos: number }) {
  return (
    <div className="space-y-5">
      <div className="panel space-y-5 p-5">
        {Array.from({ length: campos }, (_, i) => (
          <div key={i}>
            <Silueta className="mb-2 h-3.5 w-24" />
            <Silueta radio="rounded-xl" className="h-12 w-full" />
          </div>
        ))}
      </div>
      <div className="flex gap-3">
        <Silueta radio="rounded-full" className="h-12 flex-1" />
        <Silueta radio="rounded-full" className="h-12 flex-1" />
      </div>
    </div>
  );
}

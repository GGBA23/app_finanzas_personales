"use client";

import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { eliminarTransaccion } from "./acciones";

/**
 * Borrado en dos pasos: el primer toque pide confirmación en la misma fila;
 * solo "Borrar" elimina. Se cancela con "No", con Escape o tocando fuera.
 */
export function BotonEliminar({
  id,
  titulo,
  volver = false,
}: {
  id: number;
  titulo: string;
  /** Tras borrar, volver a la lista (se usa en el detalle del movimiento). */
  volver?: boolean;
}) {
  const [confirmando, setConfirmando] = useState(false);
  const contenedor = useRef<HTMLDivElement>(null);
  const botonBorrar = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!confirmando) return;
    botonBorrar.current?.focus();

    const alTocarFuera = (e: PointerEvent) => {
      if (!contenedor.current?.contains(e.target as Node)) setConfirmando(false);
    };
    const alPulsarTecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") setConfirmando(false);
    };
    document.addEventListener("pointerdown", alTocarFuera);
    document.addEventListener("keydown", alPulsarTecla);
    return () => {
      document.removeEventListener("pointerdown", alTocarFuera);
      document.removeEventListener("keydown", alPulsarTecla);
    };
  }, [confirmando]);

  if (!confirmando) {
    return (
      <button
        type="button"
        onClick={() => setConfirmando(true)}
        aria-label={`Eliminar movimiento: ${titulo}`}
        title="Eliminar movimiento"
        className="rounded-lg p-2 text-tenue transition hover:bg-gasto/10 hover:text-gasto"
      >
        <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" aria-hidden>
          <path
            d="M5 7h14M10 7V5.5A1.5 1.5 0 0 1 11.5 4h1A1.5 1.5 0 0 1 14 5.5V7m-7 0 .8 11.1A2 2 0 0 0 9.8 20h4.4a2 2 0 0 0 2-1.9L17 7"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    );
  }

  return (
    <div ref={contenedor} role="group" aria-label="Confirmar eliminación" className="flex items-center gap-1">
      <form action={eliminarTransaccion}>
        <input type="hidden" name="id" value={id} />
        {volver && <input type="hidden" name="volver" value="1" />}
        <BotonConfirmar referencia={botonBorrar} />
      </form>
      <button
        type="button"
        onClick={() => setConfirmando(false)}
        className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-marino/80 transition hover:bg-marino/5"
      >
        No
      </button>
    </div>
  );
}

function BotonConfirmar({
  referencia,
}: {
  referencia: React.RefObject<HTMLButtonElement | null>;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      ref={referencia}
      type="submit"
      disabled={pending}
      className="rounded-lg bg-gasto/10 px-2.5 py-1.5 text-xs font-semibold text-gasto transition hover:bg-gasto/15 disabled:opacity-60"
    >
      {pending ? "Borrando…" : "Borrar"}
    </button>
  );
}

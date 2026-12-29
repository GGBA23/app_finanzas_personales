"use client";

import { useEffect, useId, useRef, useState } from "react";

/**
 * Ícono "?" que explica una métrica. El globo se ubica respecto del bloque que
 * lo contiene (debe ser `relative`), así nunca se sale de la pantalla.
 */
export function Ayuda({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  const [abierta, setAbierta] = useState(false);
  // El texto sigue puesto hasta que el globo termina de cerrarse
  const [montada, setMontada] = useState(false);
  const [origen, setOrigen] = useState(0);
  const caja = useRef<HTMLSpanElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    if (!abierta) return;
    function alTocar(e: PointerEvent) {
      if (!caja.current?.contains(e.target as Node)) setAbierta(false);
    }
    function alTeclear(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      setAbierta(false);
      boton.current?.focus();
    }
    document.addEventListener("pointerdown", alTocar);
    document.addEventListener("keydown", alTeclear);
    return () => {
      document.removeEventListener("pointerdown", alTocar);
      document.removeEventListener("keydown", alTeclear);
    };
  }, [abierta]);

  function alternar() {
    if (!abierta && boton.current) {
      // El globo nace del "?": su centro, medido desde el borde del globo (inset-x-3)
      setOrigen(boton.current.offsetLeft + boton.current.offsetWidth / 2 - 12);
      setMontada(true);
    }
    setAbierta(!abierta);
  }

  return (
    <span ref={caja} className="inline-flex">
      <button
        ref={boton}
        type="button"
        aria-label={`Qué significa: ${titulo}`}
        aria-expanded={abierta}
        aria-controls={id}
        onClick={alternar}
        className="group/ayuda -m-2 p-2 opacity-60 transition hover:opacity-100 aria-expanded:opacity-100"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className="h-4 w-4 transition-transform duration-350 ease-resorte group-aria-expanded/ayuda:scale-120 group-aria-expanded/ayuda:rotate-12"
          aria-hidden
        >
          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
          <path
            d="M9.6 9.6a2.4 2.4 0 1 1 3.5 2.1c-.7.4-1.1.9-1.1 1.7"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <circle cx="12" cy="16.6" r="1.1" fill="currentColor" />
        </svg>
      </button>
      <span
        id={id}
        role="status"
        onTransitionEnd={() => !abierta && setMontada(false)}
        style={{ transformOrigin: `${origen}px 0` }}
        className={`absolute inset-x-3 top-12 z-30 block rounded-xl border border-borde bg-bloque p-4 text-sm font-normal text-suave shadow-lg shadow-marino/15 transition-[opacity,scale,translate,visibility] ${
          abierta
            ? "duration-300 ease-resorte"
            : "invisible -translate-y-1.5 scale-85 opacity-0 duration-150 ease-in"
        }`}
      >
        {montada && children}
      </span>
    </span>
  );
}

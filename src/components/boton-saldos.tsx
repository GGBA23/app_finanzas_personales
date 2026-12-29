"use client";

import { useEffect, useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";

const COOKIE = "ocultar_saldos";

/** Muestra u oculta los saldos en toda la app; la preferencia queda en este navegador. */
export function BotonSaldos({ oculto }: { oculto: boolean }) {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  // El ojo cambia al tocarlo, sin esperar a que el servidor responda
  const [cerrado, setCerrado] = useOptimistic(oculto);

  // Mientras llegan los montos nuevos, los `.saldo` quedan desenfocados (globals.css)
  useEffect(() => {
    if (!pendiente) return;
    document.documentElement.dataset.saldos = "cambiando";
    return () => {
      // Un cuadro después, para que lo recién aparecido también se enfoque de a pocos
      requestAnimationFrame(() => delete document.documentElement.dataset.saldos);
    };
  }, [pendiente]);

  function alternar() {
    document.cookie = oculto
      ? `${COOKIE}=; path=/; max-age=0; samesite=lax`
      : `${COOKIE}=1; path=/; max-age=31536000; samesite=lax`;
    iniciar(() => {
      setCerrado(!oculto);
      router.refresh();
    });
  }

  return (
    <button
      type="button"
      onClick={alternar}
      disabled={pendiente}
      aria-pressed={cerrado}
      aria-label={cerrado ? "Mostrar saldos" : "Ocultar saldos"}
      title={cerrado ? "Mostrar saldos" : "Ocultar saldos"}
      className="rounded-lg p-2 text-suave transition hover:bg-marino/5 hover:text-marino"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className={`h-5 w-5 ${pendiente ? "animate-parpadeo" : ""}`}
        aria-hidden
      >
        <path
          d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.6" />
        {/* La raya se dibuja al ocultar y se borra al mostrar */}
        <path
          d="M4 4l16 16"
          pathLength={1}
          strokeDasharray="1 2"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          className={`transition-[stroke-dashoffset,opacity] duration-300 ease-out ${
            cerrado ? "opacity-100 [stroke-dashoffset:0]" : "opacity-0 [stroke-dashoffset:1]"
          }`}
        />
      </svg>
    </button>
  );
}

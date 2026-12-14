"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";

const COOKIE = "ocultar_saldos";

/** Muestra u oculta los saldos en toda la app; la preferencia queda en este navegador. */
export function BotonSaldos({ oculto }: { oculto: boolean }) {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();

  function alternar() {
    document.cookie = oculto
      ? `${COOKIE}=; path=/; max-age=0; samesite=lax`
      : `${COOKIE}=1; path=/; max-age=31536000; samesite=lax`;
    iniciar(() => router.refresh());
  }

  return (
    <button
      type="button"
      onClick={alternar}
      disabled={pendiente}
      aria-pressed={oculto}
      aria-label={oculto ? "Mostrar saldos" : "Ocultar saldos"}
      title={oculto ? "Mostrar saldos" : "Ocultar saldos"}
      className="rounded-lg p-2 text-niebla-500 transition hover:bg-white/5 hover:text-niebla-300 disabled:opacity-50"
    >
      <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden>
        <path
          d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.6" />
        {oculto && (
          <path d="M4 4l16 16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        )}
      </svg>
    </button>
  );
}

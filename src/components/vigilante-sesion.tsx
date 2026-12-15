"use client";

import { useEffect } from "react";
import { INACTIVIDAD_MS } from "@/lib/sesion-limite";

/** Cada cuánto, como máximo, se avisa al servidor que hay actividad. */
const AVISO_MS = 60 * 1000;
const EVENTOS = ["pointerdown", "keydown", "scroll", "touchstart"] as const;

/**
 * Cuenta la actividad que no llega al servidor (escribir en un formulario,
 * desplazarse) y, si pasan 30 minutos sin nada, recarga la página: el proxy
 * cierra la sesión y lleva al login, así los saldos no quedan a la vista.
 * Al volver a la pestaña (o al celular) revisa en el acto.
 */
export function VigilanteSesion() {
  useEffect(() => {
    let ultima = Date.now();
    let ultimoAviso = ultima;

    const revisar = () => {
      if (Date.now() - ultima > INACTIVIDAD_MS) window.location.reload();
    };

    const actividad = () => {
      revisar();
      ultima = Date.now();
      if (ultima - ultimoAviso < AVISO_MS) return;
      ultimoAviso = ultima;
      fetch("/api/actividad", { method: "POST", keepalive: true })
        .then((r) => {
          if (r.redirected) window.location.reload();
        })
        .catch(() => {});
    };

    const alVolver = () => {
      if (document.visibilityState === "visible") revisar();
    };

    EVENTOS.forEach((e) =>
      window.addEventListener(e, actividad, { passive: true, capture: true }),
    );
    document.addEventListener("visibilitychange", alVolver);
    window.addEventListener("pageshow", revisar);
    const intervalo = window.setInterval(revisar, 30 * 1000);

    return () => {
      EVENTOS.forEach((e) =>
        window.removeEventListener(e, actividad, { capture: true }),
      );
      document.removeEventListener("visibilitychange", alVolver);
      window.removeEventListener("pageshow", revisar);
      window.clearInterval(intervalo);
    };
  }, []);

  return null;
}

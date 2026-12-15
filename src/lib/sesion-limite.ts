/**
 * Límites de la sesión, por seguridad: se cierra tras un rato sin usar la app
 * y, aunque se use sin parar, a las pocas horas de haber iniciado sesión.
 * Sin dependencias: lo usan el proxy, el navegador y las pruebas.
 */

export const INACTIVIDAD_MS = 30 * 60 * 1000;
export const MAXIMO_SESION_MS = 12 * 60 * 60 * 1000;

/** Cookie (solo servidor) con la hora de la última petición del usuario. */
export const COOKIE_ACTIVIDAD = "fp_actividad";

export type MotivoCierre = "inactividad" | "maximo";

export const MENSAJES_CIERRE: Record<MotivoCierre, string> = {
  inactividad: "Tu sesión se cerró tras 30 minutos sin actividad.",
  maximo: "Por seguridad, la sesión dura como máximo 12 horas.",
};

/**
 * Decide si hay que cerrar la sesión. Las horas son milisegundos del reloj del
 * servidor; `inicioSesion` es el último inicio de sesión con contraseña.
 */
export function motivoCierre({
  ahora,
  ultimaActividad,
  inicioSesion,
}: {
  ahora: number;
  ultimaActividad: number | null;
  inicioSesion: number | null;
}): MotivoCierre | null {
  if (inicioSesion !== null && ahora - inicioSesion > MAXIMO_SESION_MS) {
    return "maximo";
  }
  // Recién iniciada la sesión la cookie puede ser de una sesión anterior.
  const ultima = Math.max(ultimaActividad ?? 0, inicioSesion ?? 0);
  if (ultima > 0 && ahora - ultima > INACTIVIDAD_MS) return "inactividad";
  return null;
}

export function esMotivoCierre(valor: unknown): valor is MotivoCierre {
  return valor === "inactividad" || valor === "maximo";
}

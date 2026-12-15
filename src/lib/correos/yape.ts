/**
 * Lector del correo "¡Acabas de yapear exitosamente!" (notificaciones@yape.pe).
 *
 * El correo no dice de qué cuenta salió el dinero: solo los últimos 3 dígitos
 * del celular del yapero. Ese número se asocia a la cuenta BCP afiliada a Yape.
 */
import { leerFecha, leerMonto, type ResultadoLectura } from "./parser.ts";

const ETIQUETAS =
  "Monto de yapeo|Yapero|Tu n[uú]mero de celular|Fecha y Hora de la operaci[oó]n|Celular del Beneficiario|Nombre del Beneficiario|N\\s*[°º]\\s*de operaci[oó]n|\\*?Por tu seguridad";

/** Texto entre una etiqueta y la siguiente. */
function campo(texto: string, etiqueta: string): string | null {
  const m = texto.match(
    new RegExp(`(?:${etiqueta})\\s*\\*?\\s*:?\\s*(.*?)\\s*(?=(?:${ETIQUETAS})|$)`, "i"),
  );
  return m?.[1].trim() || null;
}

/** "Ana Per*" → "Ana Per" (Yape oculta el resto del apellido). */
function sinAsterisco(nombre: string | null) {
  return nombre?.replace(/\*+$/, "").trim() || null;
}

export function leerCorreoYape(texto: string): ResultadoLectura {
  if (!/acabas de yapear/i.test(texto)) {
    return { ok: false, motivo: "No es un aviso de yapeo enviado." };
  }

  const importe = leerMonto(campo(texto, "Monto de yapeo") ?? undefined);
  if (!importe) return { ok: false, motivo: "No se pudo leer el monto del yapeo." };

  const fecha = leerFecha(campo(texto, "Fecha y Hora de la operaci[oó]n") ?? undefined);
  if (!fecha) return { ok: false, motivo: "No se pudo leer la fecha del yapeo." };

  const digitos = campo(texto, "Tu n[uú]mero de celular")?.match(/(\d{3})$/)?.[1];
  if (!digitos) return { ok: false, motivo: "No se pudo leer tu número de celular." };

  const numeroOperacion =
    campo(texto, "N\\s*[°º]\\s*de operaci[oó]n")?.match(/^\d{4,}/)?.[0] ?? null;

  return {
    ok: true,
    datos: {
      formato: "yapeo",
      operacion: "Yapeo",
      ...importe,
      fecha,
      numeroOperacion,
      origen: { tipo: "yape", digitos, nombre: null, moneda: null },
      destino: null,
      contraparte: sinAsterisco(campo(texto, "Nombre del Beneficiario")),
    },
  };
}

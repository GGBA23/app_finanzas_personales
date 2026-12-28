/**
 * Lector de los correos de Yape (notificaciones@yape.pe):
 *   · "¡Acabas de yapear exitosamente!" (yapeo a una persona);
 *   · "Tu yapeo de servicio ha sido confirmado" (pago de un servicio).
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
  if (esPagoDeServicio(texto)) return leerPagoServicio(texto);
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

// ---------------------------------------------------------------------------
// Pago de servicio con Yape ("¡Tu pago fue realizado!")
// ---------------------------------------------------------------------------

const ETIQUETAS_SERVICIO =
  "Monto pagado|Yapero\\(a\\)|N[uú]mero de celular|Fecha y hora|N\\s*[°º]\\s*de operaci[oó]n Yape|Detalle del servicio|Empresa|Servicio|C[oó]digo de usuario|Titular del servicio|ID DE VENTA";

/** Texto entre una etiqueta y la siguiente ("Servicio" no es "Detalle del servicio"). */
function campoServicio(texto: string, etiqueta: string): string | null {
  const m = texto.match(
    new RegExp(
      `(?:^|\\s)(?<!del\\s)(?:${etiqueta})\\s*:?\\s*(.*?)\\s*(?=\\s(?:${ETIQUETAS_SERVICIO})(?:\\s|:|$)|$)`,
      "i",
    ),
  );
  return m?.[1].trim() || null;
}

/** Texto de un correo de Yape normalizado a una línea. */
function plano(texto: string) {
  return texto.replace(/\s+/g, " ").trim();
}

export function esPagoDeServicio(texto: string) {
  const t = plano(texto);
  return /tu pago fue realizado/i.test(t) && /monto pagado/i.test(t);
}

function leerPagoServicio(textoOriginal: string): ResultadoLectura {
  const texto = plano(textoOriginal);

  const importe = leerMonto(campoServicio(texto, "Monto pagado") ?? undefined);
  if (!importe) return { ok: false, motivo: "No se pudo leer el monto del pago." };

  const fecha = leerFecha(campoServicio(texto, "Fecha y hora") ?? undefined);
  if (!fecha) return { ok: false, motivo: "No se pudo leer la fecha del pago." };

  const digitos = campoServicio(texto, "N[uú]mero de celular")?.match(/(\d{3})$/)?.[1];
  if (!digitos) return { ok: false, motivo: "No se pudo leer tu número de celular." };

  const servicio = campoServicio(texto, "Servicio");
  return {
    ok: true,
    datos: {
      formato: "pago_servicio",
      operacion: servicio ? `Pago de servicio: ${servicio}` : "Pago de servicio",
      ...importe,
      fecha,
      numeroOperacion:
        campoServicio(texto, "N\\s*[°º]\\s*de operaci[oó]n Yape")?.match(/^\d{4,}/)?.[0] ?? null,
      origen: { tipo: "yape", digitos, nombre: null, moneda: null },
      destino: null,
      // La empresa identifica mejor el gasto que el servicio ("Recarga de Tarjetas").
      contraparte: campoServicio(texto, "Empresa") ?? servicio,
    },
  };
}

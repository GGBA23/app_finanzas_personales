import { timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { esAvisoSinMovimiento, htmlATexto } from "@/lib/correos/parser";
import { leerCorreo } from "@/lib/correos/leer";
import { BANCO_BOLETAS, procesarBoleta, procesarEvento } from "@/lib/correos/procesar";
import { leerBoletaKambista } from "@/lib/correos/boleta-cambio";
import type { EventoEntrada } from "@/lib/tipos";

/**
 * Recibe un correo del BCP, de Yape o de Kambista, enviado por el script de Gmail (scripts/gmail-bcp.gs).
 * Protegido con INGESTA_TOKEN; escribe con la secret key porque no hay sesión.
 *
 * Cuerpo: { mensaje_id, asunto, remitente, recibido_en, html?, texto?, adjuntos? }
 * adjuntos: [{ nombre, base64 }] — solo los PDF de Kambista (boleta del cambio).
 */

const REMITENTE_BCP = /@notificacionesbcp\.com\.pe>?\s*$/i;
const REMITENTE_KAMBISTA = /@kambista\.com>?\s*$/i;
const REMITENTE_YAPE = /@yape\.pe>?\s*$/i;
const MAX_PDF_BYTES = 2 * 1024 * 1024;

function tokenValido(request: Request) {
  const esperado = process.env.INGESTA_TOKEN;
  if (!esperado || esperado.length < 24) return false;
  const recibido = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const a = Buffer.from(recibido);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

function respuesta(status: number, cuerpo: Record<string, unknown>) {
  return Response.json(cuerpo, { status });
}

export async function POST(request: Request) {
  if (!tokenValido(request)) return respuesta(401, { error: "No autorizado" });

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return respuesta(400, { error: "JSON inválido" });
  }

  const mensajeId = typeof body.mensaje_id === "string" ? body.mensaje_id.trim() : "";
  const remitente = typeof body.remitente === "string" ? body.remitente : "";
  const html = typeof body.html === "string" ? body.html : "";
  const textoPlano = typeof body.texto === "string" ? body.texto : "";

  if (!mensajeId) return respuesta(400, { error: "Falta mensaje_id" });
  if (REMITENTE_KAMBISTA.test(remitente)) return recibirBoleta(body, mensajeId);
  const esYape = REMITENTE_YAPE.test(remitente);
  if (!esYape && !REMITENTE_BCP.test(remitente)) {
    return respuesta(422, { error: "El remitente no es el BCP, Yape ni Kambista" });
  }
  if (!html && !textoPlano) return respuesta(400, { error: "Falta el cuerpo del correo" });

  const texto = (html ? htmlATexto(html) : textoPlano.replace(/\s+/g, " ").trim()).slice(0, 20000);
  const lectura = leerCorreo(esYape ? "Yape" : "BCP", texto);
  // Yape también manda promociones: si no parece un aviso de yapeo, se ignora sin guardarlo.
  if (esYape && !lectura.ok && !/monto de yapeo|monto pagado/i.test(texto)) {
    return respuesta(422, { error: lectura.motivo });
  }
  // Avisos del BCP sin dinero de por medio (contacto favorito): tampoco se guardan.
  if (!lectura.ok && esAvisoSinMovimiento(texto)) {
    return respuesta(422, { error: "Aviso del BCP sin movimiento de dinero" });
  }
  const recibidoEn =
    typeof body.recibido_en === "string" && !Number.isNaN(Date.parse(body.recibido_en))
      ? body.recibido_en
      : null;

  let db: ReturnType<typeof createAdminClient>;
  try {
    db = createAdminClient();
  } catch (e) {
    return respuesta(500, { error: (e as Error).message });
  }
  const { data, error } = await db
    .from("eventos_entrada")
    .insert({
      banco: esYape ? "Yape" : "BCP",
      mensaje_id: mensajeId,
      asunto: typeof body.asunto === "string" ? body.asunto.slice(0, 300) : null,
      recibido_en: recibidoEn,
      texto,
      ...(lectura.ok
        ? {
            formato: lectura.datos.formato,
            numero_operacion: lectura.datos.numeroOperacion,
            datos: lectura.datos,
            estado: "pendiente",
          }
        : { estado: "error", motivo: lectura.motivo }),
    })
    .select("*")
    .single();

  if (error) {
    // Mismo mensaje o mismo número de operación ya recibido: no es un error.
    if (error.code === "23505") return respuesta(200, { estado: "duplicado" });
    return respuesta(500, { error: error.message });
  }

  const evento = data as EventoEntrada;
  if (!lectura.ok) {
    return respuesta(200, { evento_id: evento.id, estado: "error", motivo: lectura.motivo });
  }

  const resultado = await procesarEvento(db, evento);
  return respuesta(200, { evento_id: evento.id, ...resultado });
}

/** Texto de un PDF adjunto. null si no es un PDF legible. */
async function textoDelPdf(base64: string): Promise<string | null> {
  const bytes = Buffer.from(base64, "base64");
  if (bytes.length > MAX_PDF_BYTES || bytes.subarray(0, 5).toString("latin1") !== "%PDF-") return null;
  try {
    const { extractText, getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(new Uint8Array(bytes));
    const { text } = await extractText(pdf, { mergePages: true });
    return text;
  } catch {
    return null;
  }
}

/** Correo de Kambista: lee la boleta adjunta y la cruza con el envío avisado por el BCP. */
async function recibirBoleta(body: Record<string, unknown>, mensajeId: string) {
  const adjuntos = Array.isArray(body.adjuntos) ? body.adjuntos : [];
  let lectura: ReturnType<typeof leerBoletaKambista> | null = null;
  let texto = "";
  for (const a of adjuntos.slice(0, 5)) {
    const base64 = a && typeof a.base64 === "string" ? a.base64 : "";
    const extraido = base64 ? await textoDelPdf(base64) : null;
    if (!extraido) continue;
    lectura = leerBoletaKambista(extraido);
    texto = extraido;
    if (lectura.ok) break;
  }
  // Correos de Kambista sin boleta de cambio (promociones, avisos): se ignoran sin guardarlos.
  if (!lectura?.ok) {
    return respuesta(422, { error: lectura?.motivo ?? "El correo no trae una boleta de cambio en PDF" });
  }

  let db: ReturnType<typeof createAdminClient>;
  try {
    db = createAdminClient();
  } catch (e) {
    return respuesta(500, { error: (e as Error).message });
  }
  const { data, error } = await db
    .from("eventos_entrada")
    .insert({
      banco: BANCO_BOLETAS,
      mensaje_id: mensajeId,
      asunto: typeof body.asunto === "string" ? body.asunto.slice(0, 300) : null,
      recibido_en:
        typeof body.recibido_en === "string" && !Number.isNaN(Date.parse(body.recibido_en))
          ? body.recibido_en
          : null,
      texto: texto.slice(0, 20000),
      formato: lectura.datos.formato,
      numero_operacion: lectura.datos.operacion,
      datos: lectura.datos,
      estado: "pendiente",
    })
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505") return respuesta(200, { estado: "duplicado" });
    return respuesta(500, { error: error.message });
  }

  const resultado = await procesarBoleta(db, { id: data.id, datos: lectura.datos });
  return respuesta(200, { evento_id: data.id, ...resultado });
}

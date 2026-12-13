import { timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { htmlATexto, leerCorreoBCP } from "@/lib/correos/parser";
import { procesarEvento } from "@/lib/correos/procesar";
import type { EventoEntrada } from "@/lib/tipos";

/**
 * Recibe un correo del BCP enviado por el script de Gmail (scripts/gmail-bcp.gs).
 * Protegido con INGESTA_TOKEN; escribe con la secret key porque no hay sesión.
 *
 * Cuerpo: { mensaje_id, asunto, remitente, recibido_en, html?, texto? }
 */

const REMITENTE_BCP = /@notificacionesbcp\.com\.pe>?\s*$/i;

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
  if (!REMITENTE_BCP.test(remitente)) {
    return respuesta(422, { error: "El remitente no es el BCP" });
  }
  if (!html && !textoPlano) return respuesta(400, { error: "Falta el cuerpo del correo" });

  const texto = (html ? htmlATexto(html) : textoPlano.replace(/\s+/g, " ").trim()).slice(0, 20000);
  const lectura = leerCorreoBCP(texto);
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

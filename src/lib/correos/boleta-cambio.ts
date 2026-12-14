import { normalizar } from "./parser.ts";

/**
 * Boleta electrónica que Kambista adjunta al correo "¡Operación finalizada con éxito!".
 * El correo no trae el detalle; la boleta sí: monedas, monto y tipo de cambio.
 * Con ella se completa el lado que llega del cambio avisado por el BCP.
 *
 * Sin dependencias ni alias "@/": se prueba directo con `node --test`.
 * Trabaja sobre el texto ya extraído del PDF.
 */

type Moneda = "PEN" | "USD";

export type DatosBoleta = {
  formato: "boleta_cambio";
  casa: "Kambista";
  /** Código de la operación en Kambista. */
  operacion: string | null;
  /** Fecha de emisión, AAAA-MM-DD (hora de Lima). */
  fecha: string;
  /** "CAMBIO DE USD 29 A PEN": de qué moneda a cuál, y el monto que se menciona. */
  desde: Moneda;
  hacia: Moneda;
  montoDescrito: number | null;
  monedaDescrita: Moneda | null;
  /** Soles por dólar. */
  tipoCambio: number;
  total: number;
  monedaTotal: Moneda;
};

export type ResultadoBoleta = { ok: true; datos: DatosBoleta } | { ok: false; motivo: string };

function numero(valor: string | undefined): number | null {
  if (!valor) return null;
  const n = Number(valor.replace(/,/g, ""));
  return Number.isFinite(n) && n > 0 ? n : null;
}

function moneda(valor: string | undefined): Moneda | null {
  const v = normalizar(valor ?? "");
  if (/^(pen|soles|s\/)$/.test(v)) return "PEN";
  if (/^(usd|dolares|us\$|\$)$/.test(v)) return "USD";
  return null;
}

export function leerBoletaKambista(texto: string): ResultadoBoleta {
  const t = texto.replace(/\s+/g, " ");
  if (!/kambista/i.test(t)) return { ok: false, motivo: "No es una boleta de Kambista." };

  // "CAMBIO DE USD 29 A PEN" (o "CAMBIO DE PEN A USD 413"), y luego el tipo de cambio.
  const cambio = t.match(
    /CAMBIO DE (USD|PEN)\s*([\d,]+(?:\.\d+)?)?\s+A\s+(USD|PEN)\s*([\d,]+(?:\.\d+)?)?\s*,?\s*TIPO DE CAMBIO\s*:?\s*([\d.]+)/i,
  );
  if (!cambio) return { ok: false, motivo: "La boleta no describe un cambio de moneda." };
  const desde = moneda(cambio[1])!;
  const hacia = moneda(cambio[3])!;
  const tipoCambio = numero(cambio[5]);
  if (desde === hacia || !tipoCambio) {
    return { ok: false, motivo: "No se pudo leer el tipo de cambio de la boleta." };
  }
  const montoDesde = numero(cambio[2]);
  const montoHacia = numero(cambio[4]);

  const fecha = t.match(/FECHA (?:DE )?EMISI[OÓ]N\s*:\s*(\d{2})\/(\d{2})\/(\d{4})/i);
  const total = t.match(/\bTOTAL\s*:?\s*(S\/|US\$|\$)\s*([\d,]+\.\d+)/i);
  const monedaDoc = t.match(/\bMONEDA\s*:\s*(SOLES|D[OÓ]LARES)/i);
  const monedaTotal = moneda(total?.[1]) ?? moneda(monedaDoc?.[1]);
  const importe = numero(total?.[2]);
  if (!fecha || !importe || !monedaTotal) {
    return { ok: false, motivo: "Faltan la fecha o el total en la boleta." };
  }

  const operacion =
    t.match(/boleta de la operaci[oó]n\s*:?\s*([A-Za-z0-9-]+)/i)?.[1] ??
    t.match(/\b([a-z0-9]{6,})\s+CAMBIO DE/i)?.[1] ??
    null;

  return {
    ok: true,
    datos: {
      formato: "boleta_cambio",
      casa: "Kambista",
      operacion,
      fecha: `${fecha[3]}-${fecha[2]}-${fecha[1]}`,
      desde,
      hacia,
      montoDescrito: montoDesde ?? montoHacia,
      monedaDescrita: montoDesde ? desde : montoHacia ? hacia : null,
      tipoCambio,
      total: importe,
      monedaTotal,
    },
  };
}

const centavos = (n: number) => Math.round(n * 100);
const redondear = (n: number) => centavos(n) / 100;
const MAX_DIAS = 3;

/**
 * Si la boleta corresponde al envío avisado por el BCP (misma moneda y monto,
 * fechas cercanas), devuelve cuánto llegó en la otra moneda. Si no, null.
 */
export function recibidoSegunBoleta(
  envio: { monto: number; moneda: string; fecha: string },
  b: DatosBoleta,
): number | null {
  if (envio.moneda !== "PEN" && envio.moneda !== "USD") return null;
  if (envio.moneda !== b.desde && envio.moneda !== b.hacia) return null;

  const dias = Math.abs(Date.parse(envio.fecha.slice(0, 10)) - Date.parse(b.fecha)) / 86_400_000;
  if (!(dias <= MAX_DIAS)) return null;

  const mismoMonto = (monto: number | null, m: Moneda | null) =>
    monto !== null && m === envio.moneda && centavos(monto) === centavos(envio.monto);
  if (!mismoMonto(b.montoDescrito, b.monedaDescrita) && !mismoMonto(b.total, b.monedaTotal)) {
    return null;
  }

  const destino: Moneda = envio.moneda === "USD" ? "PEN" : "USD";
  const esperado = redondear(
    envio.moneda === "USD" ? envio.monto * b.tipoCambio : envio.monto / b.tipoCambio,
  );
  const recibido =
    b.monedaTotal === destino
      ? b.total
      : b.monedaDescrita === destino && b.montoDescrito !== null
        ? b.montoDescrito
        : esperado;

  // El monto debe cuadrar con el tipo de cambio de la boleta.
  if (Math.abs(recibido - esperado) > Math.max(0.05, esperado * 0.01)) return null;
  return redondear(recibido);
}

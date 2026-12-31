/**
 * Lector de correos de notificación del BCP.
 *
 * Sin dependencias ni alias "@/": se prueba directo con `node --test`.
 * Trabaja sobre texto plano: el HTML se aplana antes con `htmlATexto`.
 */

export type MonedaCorreo = "PEN" | "USD" | "EUR";

export type FormatoCorreo =
  | "consumo_debito"
  | "consumo_credito"
  | "pago_servicio"
  | "transferencia_terceros"
  | "transferencia_propia"
  | "pago_tarjeta"
  | "yapeo";

/** "yape": últimos 3 dígitos del celular con el que se usa Yape. */
export type TipoIdentificador = "cuenta" | "tarjeta_debito" | "tarjeta_credito" | "yape";

export type ReferenciaCuenta = {
  tipo: TipoIdentificador;
  digitos: string;
  nombre: string | null;
  moneda: MonedaCorreo | null;
};

export type DatosCorreo = {
  formato: FormatoCorreo;
  operacion: string;
  monto: number;
  moneda: MonedaCorreo;
  /** ISO 8601 con zona horaria de Lima (-05:00). */
  fecha: string;
  numeroOperacion: string | null;
  origen: ReferenciaCuenta;
  destino: ReferenciaCuenta | null;
  /** Comercio (consumos) o destinatario (transferencias a terceros). */
  contraparte: string | null;
  /** Cambio de moneda: cuánto llegó en la otra moneda, según la boleta de la casa de cambio. */
  recibido?: number | null;
};

export type ResultadoLectura =
  | { ok: true; datos: DatosCorreo }
  | { ok: false; motivo: string };

// ---------------------------------------------------------------------------
// HTML → texto
// ---------------------------------------------------------------------------

const ENTIDADES: Record<string, string> = {
  nbsp: " ",
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  aacute: "á",
  eacute: "é",
  iacute: "í",
  oacute: "ó",
  uacute: "ú",
  Aacute: "Á",
  Eacute: "É",
  Iacute: "Í",
  Oacute: "Ó",
  Uacute: "Ú",
  ntilde: "ñ",
  Ntilde: "Ñ",
  uuml: "ü",
  iquest: "¿",
  iexcl: "¡",
  deg: "°",
  ordm: "º",
};

export function htmlATexto(html: string): string {
  return colapsar(
    html
      .replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
      .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
      .replace(/&([a-z]+);/gi, (m, nombre) => ENTIDADES[nombre] ?? m),
  );
}

function colapsar(texto: string) {
  return texto.normalize("NFC").replace(/[\s ​]+/g, " ").trim();
}

/** Minúsculas y sin tildes, para comparar textos. */
export function normalizar(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

// ---------------------------------------------------------------------------
// Etiqueta → valor
// ---------------------------------------------------------------------------

/**
 * Etiquetas que el BCP usa en sus correos. Se buscan con mayúscula inicial
 * exacta: así "Desde" (etiqueta) no se confunde con "desde tu Clasica" (frase).
 */
const ETIQUETAS = [
  "Datos de la operación",
  "Total del consumo",
  "Monto transferido",
  "Monto total",
  "Monto pagado",
  "Pagado a",
  "Tipo de pago",
  "Montos",
  "Monto",
  "Operación realizada",
  "Fecha y hora",
  "Número de Tarjeta de Débito",
  "Número de tarjeta de débito",
  "Número de Tarjeta de Crédito",
  "Número de tarjeta de crédito",
  "Número de operación",
  "Empresa",
  "Comercio",
  "Enviado a",
  "Desde",
  "Mensaje",
  "Canal",
];

function escaparRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const REGEX_ETIQUETAS = new RegExp(
  `(?:^|\\s)(${[...ETIQUETAS]
    .sort((a, b) => b.length - a.length)
    .map(escaparRegex)
    .join("|")})(?=\\s|$)`,
  "g",
);

export function extraerCampos(texto: string): Map<string, string> {
  const inicio = texto.indexOf("Por tu seguridad");
  const cuerpo = inicio >= 0 ? texto.slice(inicio) : texto;

  const encontrados: { etiqueta: string; desde: number; hasta: number }[] = [];
  for (const m of cuerpo.matchAll(REGEX_ETIQUETAS)) {
    const etiqueta = m[1];
    const desde = (m.index ?? 0) + m[0].indexOf(etiqueta);
    encontrados.push({ etiqueta, desde, hasta: desde + etiqueta.length });
  }

  const campos = new Map<string, string>();
  encontrados.forEach((e, i) => {
    const fin = encontrados[i + 1]?.desde ?? cuerpo.length;
    const valor = cuerpo.slice(e.hasta, fin).trim();
    const clave = normalizar(e.etiqueta);
    // Si una etiqueta se repite, vale la primera aparición con contenido.
    if (valor && !campos.has(clave)) campos.set(clave, valor);
  });
  return campos;
}

// ---------------------------------------------------------------------------
// Valores
// ---------------------------------------------------------------------------

export function leerMonto(
  valor: string | undefined,
): { monto: number; moneda: MonedaCorreo } | null {
  if (!valor) return null;
  const m = valor.match(/(S\/\.?|US\$|USD|\$|€|EUR)\s*([\d,]+(?:\.\d{1,2})?)/);
  if (!m) return null;
  const monto = Number(m[2].replace(/,/g, ""));
  if (!Number.isFinite(monto) || monto <= 0) return null;
  const simbolo = m[1];
  const moneda: MonedaCorreo = simbolo.startsWith("S/")
    ? "PEN"
    : simbolo === "€" || simbolo === "EUR"
      ? "EUR"
      : "USD";
  return { monto, moneda };
}

const MESES: Record<string, number> = {
  enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7,
  agosto: 8, septiembre: 9, setiembre: 9, octubre: 10, noviembre: 11, diciembre: 12,
  // Abreviados ("27 Dic, 2026", pago de servicio en Yape).
  ene: 1, feb: 2, mar: 3, abr: 4, may: 5, jun: 6, jul: 7, ago: 8, sep: 9, set: 9, oct: 10,
  nov: 11, dic: 12,
};

/**
 * "12 de diciembre de 2026 - 02:33 PM" → "2026-12-12T14:33:00-05:00" (hora de Lima).
 * También sin "de" ("15 diciembre 2026 - 10:45 a. m.", correos de Yape) y con el mes
 * abreviado ("27 Dic, 2026 - 10:00 am").
 */
export function leerFecha(valor: string | undefined): string | null {
  if (!valor) return null;
  const m = normalizar(valor).match(
    /(\d{1,2})\s+(?:de\s+)?([a-z]+)\.?,?\s+(?:de\s+)?(\d{4})\D+(\d{1,2}):(\d{2})\s*(a\.?\s?m\.?|p\.?\s?m\.?)?/,
  );
  if (!m) return null;
  const mes = MESES[m[2]];
  if (!mes) return null;

  let hora = Number(m[4]);
  const ampm = m[6]?.replace(/[.\s]/g, "");
  if (ampm === "pm" && hora < 12) hora += 12;
  if (ampm === "am" && hora === 12) hora = 0;

  const p = (n: number) => String(n).padStart(2, "0");
  return `${m[3]}-${p(mes)}-${p(Number(m[1]))}T${p(hora)}:${m[5]}:00-05:00`;
}

function leerMoneda(valor: string): MonedaCorreo | null {
  const n = normalizar(valor);
  if (/moneda soles/.test(n)) return "PEN";
  if (/moneda dolares/.test(n)) return "USD";
  if (/moneda euros/.test(n)) return "EUR";
  return null;
}

/** "Clasica **** 7310 Moneda Soles" → { nombre: "Clasica", digitos: "7310", moneda: "PEN" } */
export function leerCuenta(
  valor: string | undefined,
  tipo: TipoIdentificador,
): ReferenciaCuenta | null {
  if (!valor) return null;
  const m = valor.match(/^(.*?)\s*\*+\s*(\d{4})\b/);
  if (!m) return null;
  return {
    tipo,
    digitos: m[2],
    nombre: m[1].trim() || null,
    moneda: leerMoneda(valor),
  };
}

function leerNumeroOperacion(valor: string | undefined) {
  return valor?.match(/\d{4,}/)?.[0] ?? null;
}

// ---------------------------------------------------------------------------
// Lector principal
// ---------------------------------------------------------------------------

export function leerCorreoBCP(texto: string): ResultadoLectura {
  if (esPagoDeServicio(texto)) return leerPagoServicio(texto);
  const campos = extraerCampos(colapsar(texto));
  const operacion = campos.get("operacion realizada");
  if (!operacion) {
    return { ok: false, motivo: 'El correo no tiene "Operación realizada".' };
  }

  const op = normalizar(operacion);
  const formato: FormatoCorreo | null =
    op.includes("consumo") && op.includes("debito")
      ? "consumo_debito"
      : op.includes("consumo") && op.includes("credito")
        ? "consumo_credito"
        : op.includes("entre mis cuentas")
          ? "transferencia_propia"
          : op.includes("pago de tarjeta")
            ? "pago_tarjeta"
          : op.includes("terceros")
            ? "transferencia_terceros"
            : null;

  if (!formato) {
    return { ok: false, motivo: `Formato no reconocido todavía: "${operacion}".` };
  }

  const importe = leerMonto(
    campos.get("total del consumo") ??
      campos.get("monto transferido") ??
      campos.get("monto total") ??
      campos.get("monto pagado") ??
      campos.get("monto"),
  );
  if (!importe) return { ok: false, motivo: "No se pudo leer el monto." };

  const fecha = leerFecha(campos.get("fecha y hora"));
  if (!fecha) return { ok: false, motivo: "No se pudo leer la fecha y hora." };

  const numeroOperacion = leerNumeroOperacion(campos.get("numero de operacion"));
  const base = { operacion, ...importe, fecha, numeroOperacion };

  if (formato === "consumo_debito" || formato === "consumo_credito") {
    const tipo = formato === "consumo_debito" ? "tarjeta_debito" : "tarjeta_credito";
    const tarjeta = campos.get(
      tipo === "tarjeta_debito" ? "numero de tarjeta de debito" : "numero de tarjeta de credito",
    );
    const digitos = tarjeta?.match(/(\d{4})\b/)?.[1];
    if (!digitos) return { ok: false, motivo: "No se pudo leer el número de tarjeta." };
    return {
      ok: true,
      datos: {
        formato,
        ...base,
        origen: { tipo, digitos, nombre: null, moneda: null },
        destino: null,
        contraparte: campos.get("empresa") ?? campos.get("comercio") ?? null,
      },
    };
  }

  const origen = leerCuenta(campos.get("desde"), "cuenta");
  if (!origen) return { ok: false, motivo: 'No se pudo leer la cuenta de "Desde".' };

  // Pago de tarjeta: "Pagado a VISA Platinum **** 6368". La moneda es la del pago.
  if (formato === "pago_tarjeta") {
    const tarjeta = leerCuenta(campos.get("pagado a"), "tarjeta_credito");
    if (!tarjeta) return { ok: false, motivo: 'No se pudo leer la tarjeta de "Pagado a".' };
    return {
      ok: true,
      datos: { formato, ...base, origen, destino: tarjeta, contraparte: null },
    };
  }

  const destino = leerCuenta(campos.get("enviado a"), "cuenta");
  if (!destino) return { ok: false, motivo: 'No se pudo leer la cuenta de "Enviado a".' };

  return {
    ok: true,
    datos: {
      formato,
      ...base,
      origen,
      destino,
      contraparte: formato === "transferencia_terceros" ? destino.nombre : null,
    },
  };
}

// ---------------------------------------------------------------------------
// Constancia de pago de servicio (luz, agua, celular…)
// ---------------------------------------------------------------------------

/**
 * Este correo tiene otro diseño: "Etiqueta: valor" en una sola línea, sin la
 * tabla de los demás avisos del BCP.
 */
const ETIQUETAS_PAGO =
  "Operaci[oó]n realizada|N[uú]mero de operaci[oó]n|Fecha y hora|Empresa|Servicio|Titular del servicio|C[oó]digo de usuario|Cuenta de origen|Monto total|N\\s*[°º]\\s*\\d+\\s*Doc\\.? pago|Vencimiento|Importe|Cargo fijo|Mora";

function campoPago(texto: string, etiqueta: string): string | null {
  const m = texto.match(
    new RegExp(`(?:^|\\s)(?:${etiqueta})\\s*:\\s*(.*?)\\s*(?=\\s(?:${ETIQUETAS_PAGO})\\s*:|\\sSi deseas verificar|$)`, "i"),
  );
  return m?.[1].trim() || null;
}

function esPagoDeServicio(texto: string) {
  return /Operaci[oó]n realizada\s*:\s*Pago de servicios?/i.test(colapsar(texto));
}

function leerPagoServicio(textoOriginal: string): ResultadoLectura {
  const texto = colapsar(textoOriginal);
  const operacion = campoPago(texto, "Operaci[oó]n realizada") ?? "Pago de servicios";

  const importe = leerMonto(
    campoPago(texto, "Monto total") ?? campoPago(texto, "Importe") ?? undefined,
  );
  if (!importe) return { ok: false, motivo: "No se pudo leer el monto del pago." };

  const fecha = leerFecha(campoPago(texto, "Fecha y hora") ?? undefined);
  if (!fecha) return { ok: false, motivo: "No se pudo leer la fecha del pago." };

  const cuenta = campoPago(texto, "Cuenta de origen") ?? "";
  const digitos = cuenta.match(/\*+\s*(\d{4})\b/)?.[1];
  if (!digitos) return { ok: false, motivo: 'No se pudo leer la "Cuenta de origen".' };
  const n = normalizar(cuenta);
  const tipo: TipoIdentificador = n.includes("tarjeta de credito")
    ? "tarjeta_credito"
    : n.includes("tarjeta de debito")
      ? "tarjeta_debito"
      : "cuenta";

  return {
    ok: true,
    datos: {
      formato: "pago_servicio",
      operacion,
      ...importe,
      fecha,
      numeroOperacion: leerNumeroOperacion(campoPago(texto, "N[uú]mero de operaci[oó]n") ?? undefined),
      origen: { tipo, digitos, nombre: null, moneda: leerMoneda(cuenta) },
      destino: null,
      contraparte: campoPago(texto, "Servicio") ?? campoPago(texto, "Empresa"),
    },
  };
}

// ---------------------------------------------------------------------------
// Correos que no se pudieron leer
// ---------------------------------------------------------------------------

const ETIQUETAS_MONTO = [
  "total del consumo",
  "monto transferido",
  "monto total",
  "monto",
];

/**
 * Monto de un correo de formato desconocido, solo para mostrarlo en "Por revisar":
 * primero el de una etiqueta conocida y, si no hay, el primer importe con moneda
 * del cuerpo (antes del pie de seguridad del banco). null si no hay ninguno, como
 * en los avisos que no son movimientos (contacto favorito, cambio de clave…).
 */
export function montoProbable(texto: string): { monto: number; moneda: MonedaCorreo } | null {
  const plano = colapsar(texto);
  const campos = extraerCampos(plano);
  for (const clave of ETIQUETAS_MONTO) {
    const m = leerMonto(campos.get(clave));
    if (m) return m;
  }
  const pie = plano.search(/El BCP nunca|Juntos somos m[aá]s seguros/i);
  return leerMonto(pie > 0 ? plano.slice(0, pie) : plano);
}

/** Avisos del BCP que no mueven dinero: se ignoran sin pasar por "Por revisar". */
export function esAvisoSinMovimiento(texto: string): boolean {
  return /Constancia de Favorito|contacto favorito .* fue (creado|eliminado)|Solicitaste el Estado de Cuenta/i.test(
    colapsar(texto),
  );
}

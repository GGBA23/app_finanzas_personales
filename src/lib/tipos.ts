export type Moneda = "PEN" | "USD" | "EUR";
export type TipoCuenta = "debito" | "efectivo" | "ahorro" | "tarjeta_credito";
export type TipoTransaccion = "ingreso" | "gasto" | "transferencia";
export type TipoCategoria = "ingreso" | "gasto";

export const MONEDAS: Moneda[] = ["PEN", "USD", "EUR"];

export const EN_MONEDA: Record<Moneda, string> = {
  PEN: "en soles",
  USD: "en dólares",
  EUR: "en euros",
};

export const TIPOS_CUENTA: { valor: TipoCuenta; etiqueta: string }[] = [
  { valor: "debito", etiqueta: "Débito" },
  { valor: "efectivo", etiqueta: "Efectivo" },
  { valor: "ahorro", etiqueta: "Ahorro" },
  { valor: "tarjeta_credito", etiqueta: "Tarjeta de crédito" },
];

export const ETIQUETA_TIPO_CUENTA: Record<TipoCuenta, string> = {
  debito: "Débito",
  efectivo: "Efectivo",
  ahorro: "Ahorro",
  tarjeta_credito: "Tarjeta de crédito",
};

/** Bancos que se pueden elegir al crear una cuenta (columna `banco`, migración 05). */
export type Banco = "BCP" | "INTERBANK" | "BBVA" | "SCOTIABANK" | "OTRO";

export const BANCOS: { valor: Banco; etiqueta: string }[] = [
  { valor: "BCP", etiqueta: "BCP · Banco de Crédito del Perú" },
  { valor: "INTERBANK", etiqueta: "Interbank" },
  { valor: "BBVA", etiqueta: "BBVA" },
  { valor: "SCOTIABANK", etiqueta: "Scotiabank" },
  { valor: "OTRO", etiqueta: "Otro banco" },
];

export type Cuenta = {
  id: number;
  nombre: string;
  /** Ausente si la migración 05 aún no se ejecutó; null en efectivo. */
  banco?: Banco | null;
  tipo: TipoCuenta;
  moneda: Moneda;
  saldo_inicial: number;
  activa: boolean;
  limite_credito: number | null;
  fecha_corte: number | null;
  fecha_pago: number | null;
  /** Tarjeta: deuda sin cuotas previa a la app, en su moneda y en la otra. Ausentes sin la migración 08. */
  deuda_anterior?: number;
  deuda_anterior_secundaria?: number;
  creado_en: string;
};

/** Compra en cuotas con tarjeta de crédito (migración 08). */
export type CompraCuotas = {
  id: number;
  cuenta_id: number;
  /** Gasto ya registrado por el total, al que las cuotas reemplazan. */
  transaccion_id: number | null;
  categoria_id: number | null;
  descripcion: string;
  moneda: Moneda;
  monto_cuota: number;
  /** Cuotas que faltaban cobrar al registrarla. */
  cuotas: number;
  /** Las que ya se habían cobrado antes; solo para numerar. Sin la migración 09 no viene. */
  cuotas_pagadas?: number;
  /** Mes en que se factura la primera de ellas, "2026-12-01". */
  primera_cuota: string;
  creado_en: string;
};

export type Categoria = {
  id: number;
  nombre: string;
  tipo: TipoCategoria;
};

export type Transaccion = {
  id: number;
  tipo: TipoTransaccion;
  cuenta_id: number;
  cuenta_destino_id: number | null;
  categoria_id: number | null;
  monto: number;
  moneda: Moneda;
  tipo_cambio: number | null;
  /** Pago de tarjeta: moneda de la deuda que se paga; null = la de la tarjeta (migración 07). */
  moneda_destino?: Moneda | null;
  fecha: string;
  descripcion: string | null;
  origen_registro: "telegram" | "manual" | "recurrente" | "correo";
  evento_id: number | null;
  recurrencia_id: number | null;
  creado_en: string;
};

export type SaldoCuenta = {
  cuenta_id: number;
  nombre: string;
  tipo: Exclude<TipoCuenta, "tarjeta_credito">;
  moneda: Moneda;
  saldo_inicial: number;
  saldo_actual: number;
};

export type CreditoDisponible = {
  cuenta_id: number;
  nombre: string;
  moneda: Moneda;
  limite_credito: number;
  /** Disponible de la línea: límite menos la deuda en la moneda de la tarjeta. */
  credito_disponible: number;
  /** Deuda en la moneda de la tarjeta y en la otra (PEN/USD), sin convertir (migración 07). */
  deuda?: number;
  moneda_secundaria?: Moneda;
  deuda_secundaria?: number;
};

/** Monedas en que el BCP lleva la deuda de una tarjeta de crédito. */
export const MONEDAS_TARJETA: Moneda[] = ["PEN", "USD"];

/** La otra moneda de una tarjeta bimoneda. */
export function otraMonedaTarjeta(moneda: Moneda): Moneda {
  return moneda === "USD" ? "PEN" : "USD";
}

/** "yape": últimos 3 dígitos del celular con el que se yapea desde esta cuenta (migración 06). */
export type TipoIdentificador = "cuenta" | "tarjeta_debito" | "tarjeta_credito" | "yape";

export const ETIQUETA_IDENTIFICADOR: Record<TipoIdentificador, string> = {
  cuenta: "Número de cuenta",
  tarjeta_debito: "Tarjeta de débito",
  tarjeta_credito: "Tarjeta de crédito",
  yape: "Celular de Yape",
};

/** Cuántos dígitos se guardan: los correos de Yape solo muestran 3 del celular. */
export function digitosDe(tipo: TipoIdentificador) {
  return tipo === "yape" ? 3 : 4;
}

/** Cómo se muestra un número asociado en la tarjeta de la cuenta. */
export function textoNumero(n: { tipo: TipoIdentificador; ultimos_digitos: string }) {
  return n.tipo === "yape" ? `Yape •••${n.ultimos_digitos}` : `•••• ${n.ultimos_digitos}`;
}

/** Qué números tiene sentido asociar a cada tipo de cuenta. */
export function identificadoresPermitidos(tipo: TipoCuenta): TipoIdentificador[] {
  if (tipo === "tarjeta_credito") return ["tarjeta_credito"];
  if (tipo === "efectivo") return [];
  return ["cuenta", "tarjeta_debito", "yape"];
}

/** Red de pago de una tarjeta (columna `red`, migración 04). */
export type RedTarjeta = "visa" | "mastercard" | "amex" | "diners";

export const REDES: { valor: RedTarjeta; etiqueta: string }[] = [
  { valor: "visa", etiqueta: "Visa" },
  { valor: "mastercard", etiqueta: "Mastercard" },
  { valor: "amex", etiqueta: "American Express" },
  { valor: "diners", etiqueta: "Diners Club" },
];

export function esTarjeta(tipo: TipoIdentificador) {
  return tipo === "tarjeta_debito" || tipo === "tarjeta_credito";
}

export type CategoriaTarjeta = "clasica" | "oro" | "platinum" | "signature" | "infinite";
export type ProgramaTarjeta = "latam_pass" | "qore";

/**
 * Modelos de tarjeta con diseño propio. Elegir uno fija la red, la categoría y
 * el programa de la tarjeta.
 */
export const MODELOS_TARJETA = [
  {
    id: "bcp_latam_pass_platinum",
    banco: "BCP",
    tipo: "tarjeta_credito",
    red: "visa",
    categoria: "platinum",
    programa: "latam_pass",
    etiqueta: "Visa Platinum LATAM Pass",
  },
  {
    id: "bcp_qore_platinum",
    banco: "BCP",
    tipo: "tarjeta_credito",
    red: "visa",
    categoria: "platinum",
    programa: "qore",
    etiqueta: "Visa Platinum Qore",
  },
] as const satisfies readonly {
  id: string;
  banco: Banco;
  tipo: TipoIdentificador;
  red: RedTarjeta;
  categoria: CategoriaTarjeta;
  programa: ProgramaTarjeta;
  etiqueta: string;
}[];

export type ModeloTarjeta = (typeof MODELOS_TARJETA)[number];

/** Datos de una tarjeta que se eligen en el selector "Tarjeta". */
export type DatosTarjeta = {
  red: RedTarjeta | null;
  categoria: CategoriaTarjeta | null;
  programa: ProgramaTarjeta | null;
};

export function modelosPara(banco: Banco | null | undefined, tipo: TipoIdentificador) {
  return MODELOS_TARJETA.filter((m) => m.banco === banco && m.tipo === tipo);
}

/**
 * El selector manda "modelo:<id>" o "red:<red>". Solo vale para números de tarjeta;
 * un modelo de otro banco o tipo se ignora.
 */
export function leerTarjeta(
  valor: unknown,
  tipo: TipoIdentificador,
  banco: Banco | null | undefined,
): DatosTarjeta {
  const vacio: DatosTarjeta = { red: null, categoria: null, programa: null };
  if (!esTarjeta(tipo)) return vacio;
  const [clase, clave] = String(valor ?? "").split(":");
  if (clase === "modelo") {
    const m = modelosPara(banco, tipo).find((x) => x.id === clave);
    return m ? { red: m.red, categoria: m.categoria, programa: m.programa } : vacio;
  }
  if (clase === "red" && REDES.some((r) => r.valor === clave)) {
    return { ...vacio, red: clave as RedTarjeta };
  }
  return vacio;
}

/** Valor del selector para una tarjeta ya guardada. */
export function valorTarjeta(i: Pick<Identificador, "red" | "categoria" | "programa">) {
  const m = MODELOS_TARJETA.find(
    (x) => x.programa === i.programa && x.categoria === i.categoria && x.red === i.red,
  );
  if (m) return `modelo:${m.id}`;
  return i.red ? `red:${i.red}` : "";
}

export function modeloDe(i: Pick<Identificador, "red" | "categoria" | "programa">) {
  return MODELOS_TARJETA.find(
    (x) => x.programa === i.programa && x.categoria === i.categoria && x.red === i.red,
  );
}

export type Identificador = {
  id: number;
  cuenta_id: number;
  tipo: TipoIdentificador;
  ultimos_digitos: string;
  banco: string;
  /** Ausente si la migración 04 aún no se ejecutó. */
  red?: RedTarjeta | null;
  /** Ausentes si la migración 05 aún no se ejecutó. */
  categoria?: CategoriaTarjeta | null;
  programa?: ProgramaTarjeta | null;
};

/** Red de la tarjeta de crédito de una cuenta, según su número asociado. */
export function redDeTarjeta(identificadores: Identificador[], cuentaId: number) {
  return identificadores.find((i) => i.cuenta_id === cuentaId && i.tipo === "tarjeta_credito")?.red;
}

export type ReglaCategoria = {
  id: number;
  patron: string;
  categoria_id: number;
};

export type EstadoEvento = "pendiente" | "registrado" | "descartado" | "error";

export type EventoEntrada = {
  id: number;
  origen: "correo";
  banco: string;
  mensaje_id: string;
  asunto: string | null;
  recibido_en: string | null;
  formato: string | null;
  numero_operacion: string | null;
  datos: import("./correos/parser").DatosCorreo | null;
  texto: string | null;
  estado: EstadoEvento;
  motivo: string | null;
  creado_en: string;
};

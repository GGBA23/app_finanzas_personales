export type Moneda = "PEN" | "USD" | "EUR";
export type TipoCuenta = "debito" | "efectivo" | "ahorro" | "tarjeta_credito";
export type TipoTransaccion = "ingreso" | "gasto" | "transferencia";
export type TipoCategoria = "ingreso" | "gasto";

export const MONEDAS: Moneda[] = ["PEN", "USD", "EUR"];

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

export type Cuenta = {
  id: number;
  nombre: string;
  tipo: TipoCuenta;
  moneda: Moneda;
  saldo_inicial: number;
  activa: boolean;
  limite_credito: number | null;
  fecha_corte: number | null;
  fecha_pago: number | null;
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
  credito_disponible: number;
};

export type TipoIdentificador = "cuenta" | "tarjeta_debito" | "tarjeta_credito";

export const ETIQUETA_IDENTIFICADOR: Record<TipoIdentificador, string> = {
  cuenta: "Número de cuenta",
  tarjeta_debito: "Tarjeta de débito",
  tarjeta_credito: "Tarjeta de crédito",
};

/** Qué números tiene sentido asociar a cada tipo de cuenta. */
export function identificadoresPermitidos(tipo: TipoCuenta): TipoIdentificador[] {
  if (tipo === "tarjeta_credito") return ["tarjeta_credito"];
  if (tipo === "efectivo") return [];
  return ["cuenta", "tarjeta_debito"];
}

export type Identificador = {
  id: number;
  cuenta_id: number;
  tipo: TipoIdentificador;
  ultimos_digitos: string;
  banco: string;
};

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

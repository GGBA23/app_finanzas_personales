import { redirect } from "next/navigation";
import type { PostgrestError } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import type {
  Categoria,
  CreditoDisponible,
  Cuenta,
  EventoEntrada,
  Identificador,
  ReglaCategoria,
  SaldoCuenta,
  Transaccion,
} from "./tipos";

/**
 * Error al leer datos. Si es porque la sesión se perdió (token vencido que no
 * se pudo renovar: la consulta llega como anónima y RLS la rechaza), se vuelve
 * al login en vez de mostrar una página de error.
 */
function fallaDeLectura(error: PostgrestError, que: string): never {
  const sinSesion =
    error.code === "42501" || // permiso denegado (rol anónimo)
    error.code === "PGRST301" || // JWT inválido
    error.code === "PGRST303" || // JWT vencido
    /jwt/i.test(error.message);
  // Token recién emitido que la base aún ve "del futuro": no es falta de sesión,
  // ir al login no ayuda; la página de error permite reintentar.
  const relojAdelantado = /issued at future/i.test(error.message);
  if (sinSesion && !relojAdelantado) redirect("/login");
  throw new Error(`No se pudieron leer ${que}: ${error.message}`);
}

export async function obtenerCuentas(): Promise<Cuenta[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("cuentas")
    .select("*")
    .order("activa", { ascending: false })
    .order("nombre");
  if (error) fallaDeLectura(error, "las cuentas");
  return (data ?? []) as Cuenta[];
}

export async function obtenerCategorias(): Promise<Categoria[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categorias")
    .select("*")
    .order("tipo")
    .order("nombre");
  if (error) fallaDeLectura(error, "las categorías");
  return (data ?? []) as Categoria[];
}

export async function obtenerSaldos(): Promise<SaldoCuenta[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("vw_saldos_cuentas").select("*");
  if (error) fallaDeLectura(error, "los saldos");
  return (data ?? []) as SaldoCuenta[];
}

export async function obtenerCreditos(): Promise<CreditoDisponible[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("vw_credito_disponible")
    .select("*");
  if (error) fallaDeLectura(error, "el crédito disponible");
  return (data ?? []) as CreditoDisponible[];
}

/** Crédito disponible de una tarjeta puntual (para la advertencia de la regla 6.5). */
export async function obtenerCreditoDeCuenta(
  cuentaId: number,
): Promise<CreditoDisponible | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("vw_credito_disponible")
    .select("*")
    .eq("cuenta_id", cuentaId)
    .maybeSingle();
  return (data as CreditoDisponible | null) ?? null;
}

export type FiltrosTransacciones = {
  cuentaId?: number;
  categoriaId?: number;
  tipo?: string;
  desde?: string;
  hasta?: string;
  pagina?: number;
  porPagina?: number;
};

export type TransaccionConRelaciones = Transaccion & {
  cuenta: { id: number; nombre: string; tipo: string; moneda: string } | null;
  cuenta_destino: { id: number; nombre: string; moneda: string } | null;
  categoria: { id: number; nombre: string; tipo: string } | null;
};

export async function obtenerTransacciones(filtros: FiltrosTransacciones = {}) {
  const supabase = await createClient();
  const porPagina = filtros.porPagina ?? 25;
  const pagina = Math.max(1, filtros.pagina ?? 1);
  const desdeFila = (pagina - 1) * porPagina;

  let consulta = supabase
    .from("transacciones")
    .select(
      `*,
       cuenta:cuentas!transacciones_cuenta_id_fkey (id, nombre, tipo, moneda),
       cuenta_destino:cuentas!transacciones_cuenta_destino_id_fkey (id, nombre, moneda),
       categoria:categorias (id, nombre, tipo)`,
      { count: "exact" },
    )
    .order("fecha", { ascending: false })
    .order("id", { ascending: false })
    .range(desdeFila, desdeFila + porPagina - 1);

  if (filtros.cuentaId) {
    consulta = consulta.or(
      `cuenta_id.eq.${filtros.cuentaId},cuenta_destino_id.eq.${filtros.cuentaId}`,
    );
  }
  if (filtros.categoriaId) consulta = consulta.eq("categoria_id", filtros.categoriaId);
  if (filtros.tipo) consulta = consulta.eq("tipo", filtros.tipo);
  if (filtros.desde) consulta = consulta.gte("fecha", filtros.desde);
  if (filtros.hasta) consulta = consulta.lte("fecha", filtros.hasta);

  const { data, error, count } = await consulta;
  if (error) fallaDeLectura(error, "los movimientos");

  return {
    filas: (data ?? []) as unknown as TransaccionConRelaciones[],
    total: count ?? 0,
    pagina,
    porPagina,
  };
}

export type TransaccionDetalle = TransaccionConRelaciones & {
  /** Correo del que salió, si se registró sola. */
  evento: {
    banco: string;
    asunto: string | null;
    numero_operacion: string | null;
    recibido_en: string | null;
    datos: { contraparte?: string | null; operacion?: string } | null;
  } | null;
};

export async function obtenerTransaccion(id: number): Promise<TransaccionDetalle | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("transacciones")
    .select(
      `*,
       cuenta:cuentas!transacciones_cuenta_id_fkey (id, nombre, tipo, moneda),
       cuenta_destino:cuentas!transacciones_cuenta_destino_id_fkey (id, nombre, moneda),
       categoria:categorias (id, nombre, tipo),
       evento:eventos_entrada (banco, asunto, numero_operacion, recibido_en, datos)`,
    )
    .eq("id", id)
    .maybeSingle();
  if (error) fallaDeLectura(error, "el movimiento");
  return data as unknown as TransaccionDetalle | null;
}

// ---------------------------------------------------------------------------
// Automatización por correo
// ---------------------------------------------------------------------------

export async function obtenerCuenta(id: number): Promise<Cuenta | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("cuentas").select("*").eq("id", id).maybeSingle();
  return (data as Cuenta | null) ?? null;
}

export async function obtenerIdentificadores(cuentaId?: number): Promise<Identificador[]> {
  const supabase = await createClient();
  let consulta = supabase
    .from("cuenta_identificadores")
    .select("*")
    .order("tipo")
    .order("ultimos_digitos");
  if (cuentaId) consulta = consulta.eq("cuenta_id", cuentaId);
  const { data, error } = await consulta;
  // Si la migración 02 aún no se ejecutó, la app sigue funcionando sin esto.
  if (error) return [];
  return (data ?? []) as Identificador[];
}

export async function contarPendientes(): Promise<number> {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("eventos_entrada")
    .select("id", { count: "exact", head: true })
    .in("estado", ["pendiente", "error"])
    // Las boletas de Kambista esperan solas al correo del BCP; solo se muestran si fallan.
    .or("banco.in.(BCP,Yape),estado.eq.error");
  if (error) return 0;
  return count ?? 0;
}

export async function obtenerEventosPorRevisar(): Promise<EventoEntrada[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("eventos_entrada")
    .select("*")
    .in("estado", ["pendiente", "error"])
    // Las boletas de Kambista esperan solas al correo del BCP; solo se muestran si fallan.
    .or("banco.in.(BCP,Yape),estado.eq.error")
    .order("recibido_en", { ascending: false, nullsFirst: false })
    .limit(100);
  if (error) return [];
  return (data ?? []) as EventoEntrada[];
}

export type ReglaConCategoria = ReglaCategoria & {
  categoria: { nombre: string; tipo: string } | null;
};

export async function obtenerReglas(): Promise<ReglaConCategoria[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reglas_categoria")
    .select("*, categoria:categorias (nombre, tipo)")
    .order("patron");
  if (error) return [];
  return (data ?? []) as unknown as ReglaConCategoria[];
}

export type DescripcionUsada = {
  texto: string;
  tipo: Transaccion["tipo"];
  categoriaId: number | null;
  usos: number;
};

/**
 * Descripciones que escribiste en movimientos manuales, para autocompletar.
 * Se agrupan sin importar mayúsculas ni tildes ("taxi" = "Taxi") y se muestra
 * la forma más reciente. Las de los correos (nombres de comercio) no entran.
 */
export async function obtenerDescripcionesUsadas(): Promise<DescripcionUsada[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("transacciones")
    .select("descripcion, tipo, categoria_id")
    .eq("origen_registro", "manual")
    .not("descripcion", "is", null)
    .order("fecha", { ascending: false })
    .limit(2000);
  if (error) return [];

  const clave = (t: string) =>
    t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  const grupos = new Map<string, DescripcionUsada>();
  for (const fila of data ?? []) {
    const texto = String(fila.descripcion).trim();
    if (!texto) continue;
    const k = `${fila.tipo}|${fila.categoria_id ?? ""}|${clave(texto)}`;
    const previo = grupos.get(k);
    if (previo) previo.usos++;
    else grupos.set(k, { texto, tipo: fila.tipo, categoriaId: fila.categoria_id, usos: 1 });
  }
  return [...grupos.values()].sort((a, b) => b.usos - a.usos);
}

import Link from "next/link";
import {
  obtenerCategorias,
  obtenerCuentas,
  obtenerTransacciones,
} from "@/lib/datos";
import { FilaTransaccion } from "@/components/fila-transaccion";
import { EstadoVacio } from "@/components/estado-vacio";
import { IconoMas } from "@/components/iconos";
import { Filtros } from "./filtros";
import { BotonEliminar } from "./boton-eliminar";

export const dynamic = "force-dynamic";

const POR_PAGINA = 25;

function comoNumero(v: string | string[] | undefined) {
  if (typeof v !== "string") return undefined;
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

function comoTexto(v: string | string[] | undefined) {
  return typeof v === "string" && v.trim() ? v.trim() : undefined;
}

export default async function PaginaTransacciones({
  searchParams,
}: PageProps<"/transacciones">) {
  const params = await searchParams;

  const desde = comoTexto(params.desde);
  const hasta = comoTexto(params.hasta);
  const pagina = comoNumero(params.pagina) ?? 1;
  const aviso = comoTexto(params.aviso);

  const [cuentas, categorias, resultado] = await Promise.all([
    obtenerCuentas(),
    obtenerCategorias(),
    obtenerTransacciones({
      cuentaId: comoNumero(params.cuenta),
      categoriaId: comoNumero(params.categoria),
      tipo: comoTexto(params.tipo),
      // El input es una fecha suelta; se cubre el día completo en hora local.
      desde: desde ? new Date(`${desde}T00:00:00`).toISOString() : undefined,
      hasta: hasta ? new Date(`${hasta}T23:59:59.999`).toISOString() : undefined,
      pagina,
      porPagina: POR_PAGINA,
    }),
  ]);

  const totalPaginas = Math.max(1, Math.ceil(resultado.total / POR_PAGINA));
  const query = new URLSearchParams(
    Object.entries(params).flatMap(([k, v]) =>
      typeof v === "string" && k !== "pagina" && k !== "aviso" ? [[k, v] as [string, string]] : [],
    ),
  );

  const enlacePagina = (n: number) => {
    const q = new URLSearchParams(query.toString());
    if (n > 1) q.set("pagina", String(n));
    const s = q.toString();
    return (s ? `/transacciones?${s}` : "/transacciones") as "/transacciones";
  };

  return (
    <>
      <header className="mb-7 flex items-end justify-between gap-4">
        <div>
          <p className="text-sm text-niebla-500">
            {resultado.total}{" "}
            {resultado.total === 1 ? "movimiento" : "movimientos"}
          </p>
          <h1 className="mt-1 text-3xl md:text-4xl">Movimientos</h1>
        </div>
        <Link
          href="/transacciones/nueva"
          className="btn-primario shrink-0 text-sm"
        >
          <IconoMas className="h-4 w-4" />
          Registrar
        </Link>
      </header>

      {aviso && (
        <p className="mb-5 rounded-xl border border-ambar-500/40 bg-ambar-500/10 px-4 py-3 text-sm text-ambar-300">
          {aviso}
        </p>
      )}

      <Filtros cuentas={cuentas} categorias={categorias} />

      {resultado.filas.length === 0 ? (
        <EstadoVacio
          titulo="Sin movimientos"
          detalle="No hay movimientos que coincidan. Ajusta los filtros o registra uno nuevo."
          cta={{ href: "/transacciones/nueva", texto: "Registrar movimiento" }}
        />
      ) : (
        <ul className="panel divide-y divide-white/6">
          {resultado.filas.map((t) => (
            <FilaTransaccion
              key={t.id}
              t={t}
              accion={
                <BotonEliminar
                  id={t.id}
                  titulo={t.descripcion || t.categoria?.nombre || "Transferencia"}
                />
              }
            />
          ))}
        </ul>
      )}

      {totalPaginas > 1 && (
        <nav className="mt-5 flex items-center justify-between">
          {pagina > 1 ? (
            <Link href={enlacePagina(pagina - 1)} className="btn-secundario text-sm">
              Anterior
            </Link>
          ) : (
            <span />
          )}
          <span className="cifra text-sm text-niebla-500">
            {pagina} / {totalPaginas}
          </span>
          {pagina < totalPaginas ? (
            <Link href={enlacePagina(pagina + 1)} className="btn-secundario text-sm">
              Siguiente
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </>
  );
}

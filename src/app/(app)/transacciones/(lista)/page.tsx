import Link from "next/link";
import { obtenerCategorias, obtenerCuentas, obtenerTransacciones } from "@/lib/datos";
import { DiaDeMovimientos, FilaTransaccion } from "@/components/fila-transaccion";
import { fechaDia, limiteDelDia } from "@/lib/formato";
import { diaLima, diasEntre } from "@/lib/metricas";
import { EstadoVacio } from "@/components/estado-vacio";
import { Filtros } from "../filtros";
import { BotonEliminar } from "../boton-eliminar";

export const dynamic = "force-dynamic";

const POR_PAGINA = 20;

/** "Hoy", "Ayer" o "sáb 26 dic"; con el año si no es el actual. */
function tituloDia(dia: string, hoy: string) {
  const hace = diasEntre(dia, hoy);
  if (hace === 0) return "Hoy";
  if (hace === 1) return "Ayer";
  const parte = (o: Intl.DateTimeFormatOptions) => fechaDia(dia, o).replace(".", "").toLowerCase();
  const año = dia.slice(0, 4) === hoy.slice(0, 4) ? "" : ` ${dia.slice(0, 4)}`;
  return `${parte({ weekday: "short" })} ${Number(dia.slice(8))} ${parte({ month: "short" })}${año}`;
}

function comoNumero(v: string | string[] | undefined) {
  if (typeof v !== "string") return undefined;
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

function comoTexto(v: string | string[] | undefined) {
  return typeof v === "string" && v.trim() ? v.trim() : undefined;
}

export default async function PaginaTransacciones({ searchParams }: PageProps<"/transacciones">) {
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
      buscar: comoTexto(params.q),
      // El input es una fecha suelta; se cubre el día completo en hora de Lima.
      desde: desde ? limiteDelDia(desde, "inicio").toISOString() : undefined,
      hasta: hasta ? limiteDelDia(hasta, "fin").toISOString() : undefined,
      pagina,
      porPagina: POR_PAGINA,
    }),
  ]);

  const hoy = diaLima(new Date());
  // La lista ya viene por fecha: los del mismo día quedan juntos
  const dias = Map.groupBy(resultado.filas, (t) => diaLima(t.fecha));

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
  const paginador = totalPaginas > 1 && (
    <Paginador pagina={pagina} total={totalPaginas} enlace={enlacePagina} />
  );

  return (
    <>
      <Filtros cuentas={cuentas} categorias={categorias} hoy={hoy} />

      {aviso && <p className="mb-5 aviso px-4">{aviso}</p>}

      {/* Mientras llega el resultado de un filtro, la lista anterior se atenúa */}
      <div className="transition-opacity duration-200 peer-data-cargando:opacity-45">
        {resultado.filas.length === 0 ? (
          <EstadoVacio
            titulo="Sin movimientos"
            detalle="No hay movimientos que coincidan. Ajusta los filtros o registra uno nuevo."
            cta={{ href: "/transacciones/nueva", texto: "Registrar movimiento" }}
          />
        ) : (
          <div className="panel @container animate-entrar overflow-hidden">
            <div className="flex min-h-11 items-center justify-between gap-3 border-b border-fondo py-1 pr-2 pl-5 text-sm text-suave">
              <span className="cifra">
                {resultado.total} {resultado.total === 1 ? "movimiento" : "movimientos"}
              </span>
              {paginador}
            </div>
            <ul className="divide-y divide-fondo">
              {[...dias].map(([dia, filas]) => (
                <DiaDeMovimientos key={dia} fecha={tituloDia(dia, hoy)}>
                  {filas.map((t) => (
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
                </DiaDeMovimientos>
              ))}
            </ul>
            {paginador && (
              <div className="flex justify-end border-t border-fondo py-1 pr-2">{paginador}</div>
            )}
          </div>
        )}
      </div>
    </>
  );
}

/** Página actual entre dos flechas; va arriba y abajo de la lista. */
function Paginador({
  pagina,
  total,
  enlace,
}: {
  pagina: number;
  total: number;
  enlace: (n: number) => "/transacciones";
}) {
  const flecha = (n: number, etiqueta: string, trazo: string) => {
    const icono = (
      <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden>
        <path
          d={trazo}
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
    return n < 1 || n > total ? (
      <span className="p-2 opacity-30">{icono}</span>
    ) : (
      <Link
        href={enlace(n)}
        aria-label={etiqueta}
        className="rounded-full p-2 text-marino transition hover:bg-marino/5"
      >
        {icono}
      </Link>
    );
  };

  return (
    <nav aria-label="Páginas" className="flex items-center text-sm text-suave">
      {flecha(pagina - 1, "Página anterior", "M14.5 6l-6 6 6 6")}
      <span className="cifra px-1">
        {pagina} de {total}
      </span>
      {flecha(pagina + 1, "Página siguiente", "M9.5 6l6 6-6 6")}
    </nav>
  );
}

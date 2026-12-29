import Link from "next/link";
import {
  obtenerCategorias,
  obtenerCuentas,
  obtenerDescripcionesUsadas,
  obtenerEventosPorRevisar,
  obtenerReglas,
} from "@/lib/datos";
import { createClient } from "@/lib/supabase/server";
import { cargarContexto, describirReferencia, proponer } from "@/lib/correos/procesar";
import { fechaLarga, money } from "@/lib/formato";
import { montoProbable } from "@/lib/correos/parser";
import type { Moneda } from "@/lib/tipos";
import { EstadoVacio } from "@/components/estado-vacio";
import { Plegable } from "@/components/plegable";
import { FormularioRevision } from "./formulario-revision";
import { descartarEvento, eliminarRegla, releerEvento } from "./acciones";

export const dynamic = "force-dynamic";

export default async function PaginaRevisar() {
  const [eventos, cuentas, categorias, reglas, descripciones] = await Promise.all([
    obtenerEventosPorRevisar(),
    obtenerCuentas(),
    obtenerCategorias(),
    obtenerReglas(),
    obtenerDescripcionesUsadas(),
  ]);

  const legibles = eventos.filter((e) => e.estado === "pendiente" && e.datos);
  const ilegibles = eventos.filter((e) => e.estado === "error" || !e.datos);

  const ctx = legibles.length ? await cargarContexto(await createClient()) : null;

  return (
    <>
      <header className="mb-7">
        {/* Sin pendientes, el aviso de abajo ya lo dice todo */}
        {eventos.length > 0 && (
          <p className="mb-1 text-sm text-suave">
            {eventos.length} {eventos.length === 1 ? "correo" : "correos"}
          </p>
        )}
        <h1 className="text-3xl md:text-4xl">Por revisar</h1>
        {eventos.length > 0 && (
          <p className="mt-2 max-w-xl text-sm text-suave">
            Correos del banco que no se pudieron registrar solos. Lo que confirmes aquí (un número
            de cuenta, una categoría) se recuerda para los siguientes.
          </p>
        )}
      </header>

      {eventos.length === 0 && (
        <div className="mb-4">
          <EstadoVacio
            titulo="Nada pendiente"
            detalle="Todos los correos recibidos se registraron solos."
          />
        </div>
      )}

      {legibles.length > 0 && ctx && (
        <section className="mb-10 space-y-4">
          {/* Sugerencias para el campo Descripción de cada correo. */}
          <datalist id="descripciones-usadas">
            {[...new Set(descripciones.map((d) => d.texto))].slice(0, 80).map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
          {legibles.map((e) => {
            const datos = e.datos!;
            const p = proponer(datos, ctx);
            const origenResuelto = p.cuentaId !== null;
            const destinoResuelto = p.destinoId !== null;
            return (
              <article key={e.id} className="panel overflow-hidden">
                <FormularioRevision
                  // Si otro correo enseñó algo nuevo, la propuesta cambia y el formulario se reinicia con ella.
                  key={`${p.cuentaId}-${p.destinoId}-${p.categoriaId}`}
                  eventoId={e.id}
                  datos={datos}
                  motivo={e.motivo}
                  cuentas={cuentas}
                  categorias={categorias}
                  propuesta={{
                    tipo: p.tipo,
                    cuentaId: p.cuentaId,
                    destinoId: p.destinoId,
                    categoriaId: p.categoriaId,
                    origenResuelto,
                    destinoResuelto,
                    origenTexto: describirReferencia(datos.origen),
                    destinoTexto: datos.destino ? describirReferencia(datos.destino) : null,
                    casaDeCambio: p.casaDeCambio,
                    descripcion: p.descripcion,
                  }}
                />
              </article>
            );
          })}
        </section>
      )}

      {ilegibles.length > 0 && (
        <section className="mb-10">
          <h2 className="mb-1 text-xl">No se pudieron leer</h2>
          <p className="mb-3 text-sm text-suave">
            Formatos de correo que la app todavía no conoce. Si son movimientos reales, regístralos
            a mano y envía un ejemplo para agregar el formato.
          </p>
          <ul className="panel divide-y divide-fondo">
            {ilegibles.map((e) => {
              const importe = e.texto ? montoProbable(e.texto) : null;
              return (
                <li key={e.id} className="px-4 py-3.5">
                  <div className="min-w-0">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="min-w-0 font-medium break-words text-marino">
                        {e.asunto ?? "Sin asunto"}
                      </p>
                      <p
                        className={`cifra shrink-0 text-[15px] font-semibold ${importe ? "text-marino" : "text-tenue"}`}
                      >
                        {importe ? money(importe.monto, importe.moneda as Moneda) : "Sin monto"}
                      </p>
                    </div>
                    <p className="mt-0.5 text-xs text-suave">
                      {e.recibido_en ? fechaLarga(e.recibido_en) : ""} · {e.motivo}
                    </p>
                    {!importe && (
                      <p className="mt-0.5 text-xs text-tenue">
                        No trae un monto: probablemente es un aviso, no un movimiento.
                      </p>
                    )}
                    {e.texto && (
                      <details className="mt-2 text-xs">
                        <summary className="cursor-pointer text-turquesa-osc">
                          Ver el correo
                        </summary>
                        <p className="mt-1.5 max-h-48 overflow-y-auto rounded-lg bg-fondo p-2.5 leading-relaxed whitespace-pre-line text-marino/80">
                          {e.texto.slice(0, 1500)}
                        </p>
                      </details>
                    )}
                  </div>
                  <div className="mt-2 flex flex-wrap justify-end gap-1">
                    {importe && (
                      <Link href="/transacciones/nueva" className="btn-fantasma text-xs">
                        Registrar a mano
                      </Link>
                    )}
                    {e.texto && (
                      <form action={releerEvento}>
                        <input type="hidden" name="evento_id" value={e.id} />
                        <button type="submit" className="btn-fantasma text-xs">
                          Volver a leer
                        </button>
                      </form>
                    )}
                    <form action={descartarEvento}>
                      <input type="hidden" name="evento_id" value={e.id} />
                      <button type="submit" className="btn-fantasma text-xs">
                        Descartar
                      </button>
                    </form>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <Plegable
        titulo={
          <h2 className="text-lg">
            Reglas de categoría{" "}
            <span className="cifra text-sm font-normal text-suave">{reglas.length}</span>
          </h2>
        }
      >
        <p className="px-5 pb-4 text-sm text-suave">
          Si el comercio o destinatario contiene el texto, se usa esa categoría. Se crean al
          confirmar un correo aquí arriba.
        </p>
        {reglas.length === 0 ? (
          <p className="px-5 pb-4 text-sm text-tenue">Todavía no hay reglas.</p>
        ) : (
          <ul className="divide-y divide-fondo border-t border-fondo">
            {reglas.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 py-3 pr-3 pl-5">
                <p className="min-w-0 truncate text-sm">
                  <span className="font-medium text-marino">&quot;{r.patron}&quot;</span>
                  <span className="text-suave"> → {r.categoria?.nombre ?? "—"}</span>
                </p>
                <form action={eliminarRegla}>
                  <input type="hidden" name="id" value={r.id} />
                  <button type="submit" className="btn-fantasma text-xs">
                    Quitar
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </Plegable>
    </>
  );
}

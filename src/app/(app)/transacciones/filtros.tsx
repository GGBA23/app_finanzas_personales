"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import type { Categoria, Cuenta } from "@/lib/tipos";

export function Filtros({
  cuentas,
  categorias,
}: {
  cuentas: Cuenta[];
  categorias: Categoria[];
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [abierto, setAbierto] = useState(false);

  const valor = (clave: string) => params.get(clave) ?? "";

  const activos = ["cuenta", "categoria", "tipo", "desde", "hasta"].filter((k) =>
    params.get(k),
  ).length;

  function aplicar(clave: string, nuevo: string) {
    const siguiente = new URLSearchParams(params.toString());
    if (nuevo) siguiente.set(clave, nuevo);
    else siguiente.delete(clave);
    siguiente.delete("pagina");
    siguiente.delete("aviso");
    router.push(`/transacciones?${siguiente.toString()}` as "/transacciones");
  }

  return (
    <div className="mb-5">
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        className="btn-secundario w-full text-sm md:w-auto"
      >
        Filtros
        {activos > 0 && (
          <span className="rounded-full bg-ambar-500 px-1.5 text-xs font-bold text-tinta-950">
            {activos}
          </span>
        )}
      </button>

      {abierto && (
        <div className="panel mt-3 grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="etiqueta" htmlFor="f-cuenta">
              Cuenta
            </label>
            <select
              id="f-cuenta"
              className="campo"
              value={valor("cuenta")}
              onChange={(e) => aplicar("cuenta", e.target.value)}
            >
              <option value="">Todas</option>
              {cuentas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="etiqueta" htmlFor="f-tipo">
              Tipo
            </label>
            <select
              id="f-tipo"
              className="campo"
              value={valor("tipo")}
              onChange={(e) => aplicar("tipo", e.target.value)}
            >
              <option value="">Todos</option>
              <option value="ingreso">Ingreso</option>
              <option value="gasto">Gasto</option>
              <option value="transferencia">Transferencia</option>
            </select>
          </div>

          <div>
            <label className="etiqueta" htmlFor="f-categoria">
              Categoría
            </label>
            <select
              id="f-categoria"
              className="campo"
              value={valor("categoria")}
              onChange={(e) => aplicar("categoria", e.target.value)}
            >
              <option value="">Todas</option>
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre} ({c.tipo})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="etiqueta" htmlFor="f-desde">
              Desde
            </label>
            <input
              id="f-desde"
              type="date"
              className="campo cifra"
              value={valor("desde")}
              onChange={(e) => aplicar("desde", e.target.value)}
            />
          </div>

          <div>
            <label className="etiqueta" htmlFor="f-hasta">
              Hasta
            </label>
            <input
              id="f-hasta"
              type="date"
              className="campo cifra"
              value={valor("hasta")}
              onChange={(e) => aplicar("hasta", e.target.value)}
            />
          </div>

          {activos > 0 && (
            <div className="flex items-end">
              <button
                type="button"
                onClick={() => router.push("/transacciones")}
                className="btn-fantasma"
              >
                Limpiar filtros
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

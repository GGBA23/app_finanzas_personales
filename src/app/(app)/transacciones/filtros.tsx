"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { IconoMas } from "@/components/iconos";
import { diasDelMes, sumarMeses } from "@/lib/metricas";
import type { Categoria, Cuenta } from "@/lib/tipos";

const TIPOS = [
  { valor: "", etiqueta: "Todos" },
  { valor: "gasto", etiqueta: "Gastos" },
  { valor: "ingreso", etiqueta: "Ingresos" },
  { valor: "transferencia", etiqueta: "Transferencias" },
];

const ELEGIR = "elegir";

/** Períodos de un toque; cualquier otro rango se elige con las dos fechas. */
function periodos(hoy: string) {
  const mes = hoy.slice(0, 7);
  const pasado = sumarMeses(mes, -1);
  const fin = (m: string) => `${m}-${diasDelMes(m)}`;
  return [
    { valor: "mes", etiqueta: "Este mes", desde: `${mes}-01`, hasta: fin(mes) },
    { valor: "pasado", etiqueta: "Mes pasado", desde: `${pasado}-01`, hasta: fin(pasado) },
    {
      valor: "tres",
      etiqueta: "Últimos 3 meses",
      desde: `${sumarMeses(mes, -2)}-01`,
      hasta: fin(mes),
    },
  ];
}

/** Pausa al escribir antes de buscar, en ms. */
const ESPERA = 300;

/** Encabezado con el buscador y, debajo, los filtros en una línea: se aplican al tocarlos. */
export function Filtros({
  cuentas,
  categorias,
  hoy,
}: {
  cuentas: Cuenta[];
  categorias: Categoria[];
  /** Día de hoy en Lima, "2026-12-28". */
  hoy: string;
}) {
  const router = useRouter();
  const enUrl = useSearchParams().toString();
  const [cargando, iniciar] = useTransition();
  // El filtro cambia al instante, sin esperar a que llegue la lista
  const [actual, setActual] = useOptimistic(enUrl);
  const [eligiendo, setEligiendo] = useState(false);

  // Lo escrito va por delante de la URL; solo se corrige si esta cambió por otra vía
  // (volver atrás, tocar Movimientos en el menú)
  const buscado = new URLSearchParams(enUrl).get("q") ?? "";
  const [texto, setTexto] = useState(buscado);
  const [enviado, setEnviado] = useState(buscado);
  const [visto, setVisto] = useState(buscado);
  if (!cargando && buscado !== visto) {
    setVisto(buscado);
    if (buscado !== enviado) {
      setTexto(buscado);
      setEnviado(buscado);
    }
  }
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(espera.current), []);

  const params = new URLSearchParams(actual);
  const valor = (clave: string) => params.get(clave) ?? "";
  const tipo = valor("tipo");
  const activos = ["q", "cuenta", "categoria", "tipo", "desde", "hasta"].some((k) => valor(k));

  const opciones = periodos(hoy);
  const conFechas = Boolean(valor("desde") || valor("hasta"));
  const preset = opciones.find((p) => p.desde === valor("desde") && p.hasta === valor("hasta"));
  const periodo = eligiendo ? ELEGIR : (preset?.valor ?? (conFechas ? ELEGIR : ""));

  function aplicar(cambios: Record<string, string>) {
    clearTimeout(espera.current);
    const siguiente = new URLSearchParams(actual);
    // Un filtro tocado a mitad de escribir se lleva también lo escrito
    const todos: Record<string, string> = { q: texto.trim(), ...cambios, pagina: "", aviso: "" };
    setEnviado(todos.q);
    for (const [clave, nuevo] of Object.entries(todos)) {
      if (nuevo) siguiente.set(clave, nuevo);
      else siguiente.delete(clave);
    }
    const query = siguiente.toString();
    iniciar(() => {
      setActual(query);
      const destino = (query ? `/transacciones?${query}` : "/transacciones") as "/transacciones";
      // Escribir no llena el historial: "atrás" sale de la búsqueda, no borra letra por letra
      if ("q" in cambios) router.replace(destino, { scroll: false });
      else router.push(destino);
    });
  }

  function escribir(nuevo: string) {
    setTexto(nuevo);
    clearTimeout(espera.current);
    espera.current = setTimeout(() => aplicar({ q: nuevo.trim() }), nuevo ? ESPERA : 0);
  }

  function cambiarTipo(nuevo: string) {
    // Una categoría de gasto no aplica a ingresos, ni ninguna a transferencias
    const categoria = categorias.find((c) => String(c.id) === valor("categoria"));
    const sirve = !nuevo || categoria?.tipo === nuevo;
    aplicar({ tipo: nuevo, ...(sirve ? {} : { categoria: "" }) });
  }

  function cambiarPeriodo(nuevo: string) {
    setEligiendo(nuevo === ELEGIR);
    if (nuevo === ELEGIR) return;
    const p = opciones.find((o) => o.valor === nuevo);
    aplicar({ desde: p?.desde ?? "", hasta: p?.hasta ?? "" });
  }

  const activas = cuentas.filter((c) => c.activa);
  const archivadas = cuentas.filter((c) => !c.activa);

  return (
    <div className="peer mb-4 space-y-3" data-cargando={cargando || undefined}>
      <header className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <h1 className="flex-1 text-3xl md:text-4xl">Movimientos</h1>
        <form
          role="search"
          className="relative order-last basis-full md:order-none md:basis-72"
          onSubmit={(e) => {
            e.preventDefault();
            aplicar({ q: texto.trim() });
          }}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            className="pointer-events-none absolute top-1/2 left-3.5 h-4.5 w-4.5 -translate-y-1/2 text-suave"
            aria-hidden
          >
            <path
              d="M15.5 15.5L20 20M17.5 11a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0Z"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
          <input
            type="text"
            enterKeyHint="search"
            aria-label="Buscar por nombre"
            placeholder="Buscar por nombre"
            autoComplete="off"
            maxLength={60}
            value={texto}
            onChange={(e) => escribir(e.target.value)}
            className="campo rounded-full py-2.5 pr-10 pl-10 text-sm"
          />
          {texto && (
            <button
              type="button"
              aria-label="Borrar búsqueda"
              onClick={() => escribir("")}
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-1 text-suave transition hover:bg-marino/5 hover:text-marino"
            >
              <IconoCerrar />
            </button>
          )}
        </form>
        <Link href="/transacciones/nueva" className="btn-primario shrink-0 text-sm">
          <IconoMas className="h-4 w-4" />
          Registrar
        </Link>
      </header>

      <div className="flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-center">
        <div role="group" aria-label="Tipo de movimiento" className={`${FILA} gap-1`}>
          {TIPOS.map((t) => (
            <button
              key={t.valor}
              type="button"
              aria-pressed={tipo === t.valor}
              onClick={() => cambiarTipo(t.valor)}
              className={`shrink-0 rounded-full px-3 py-2 text-sm font-medium transition active:scale-97 ${
                tipo === t.valor
                  ? "bg-marino text-fondo"
                  : "text-suave hover:bg-marino/5 hover:text-marino"
              }`}
            >
              {t.etiqueta}
            </button>
          ))}
        </div>

        <div className={`${FILA} gap-2`}>
          <select
            aria-label="Cuenta"
            className="campo campo-filtro"
            data-activo={valor("cuenta") ? "" : undefined}
            value={valor("cuenta")}
            onChange={(e) => aplicar({ cuenta: e.target.value })}
          >
            <option value="">Todas las cuentas</option>
            {activas.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
            {archivadas.length > 0 && (
              <optgroup label="Archivadas">
                {archivadas.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </optgroup>
            )}
          </select>

          {tipo !== "transferencia" && (
            <select
              aria-label="Categoría"
              className="campo campo-filtro"
              data-activo={valor("categoria") ? "" : undefined}
              value={valor("categoria")}
              onChange={(e) => aplicar({ categoria: e.target.value })}
            >
              <option value="">Todas las categorías</option>
              {(["gasto", "ingreso"] as const)
                .filter((t) => !tipo || tipo === t)
                .map((t) => (
                  <optgroup key={t} label={t === "gasto" ? "Gastos" : "Ingresos"}>
                    {categorias
                      .filter((c) => c.tipo === t)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nombre}
                        </option>
                      ))}
                  </optgroup>
                ))}
            </select>
          )}

          <select
            aria-label="Fecha"
            className="campo campo-filtro"
            data-activo={periodo ? "" : undefined}
            value={periodo}
            onChange={(e) => cambiarPeriodo(e.target.value)}
          >
            <option value="">Cualquier fecha</option>
            {opciones.map((p) => (
              <option key={p.valor} value={p.valor}>
                {p.etiqueta}
              </option>
            ))}
            <option value={ELEGIR}>Elegir fechas</option>
          </select>

          {activos && (
            <button
              type="button"
              onClick={() => {
                setEligiendo(false);
                setTexto("");
                aplicar({ q: "", cuenta: "", categoria: "", tipo: "", desde: "", hasta: "" });
              }}
              aria-label="Limpiar filtros"
              title="Limpiar filtros"
              className="shrink-0 rounded-full p-1.5 text-suave transition hover:bg-marino/5 hover:text-marino"
            >
              <IconoCerrar />
            </button>
          )}
        </div>
      </div>

      {periodo === ELEGIR && (
        <div className="flex max-w-md animate-entrar gap-3">
          {(["desde", "hasta"] as const).map((clave) => (
            <label key={clave} className="min-w-0 flex-1 text-sm text-suave">
              {clave === "desde" ? "Desde" : "Hasta"}
              <input
                type="date"
                className="campo cifra mt-1 py-2 text-sm"
                value={valor(clave)}
                onChange={(e) => {
                  setEligiendo(true);
                  aplicar({ [clave]: e.target.value });
                }}
              />
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

function IconoCerrar() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden>
      <path
        d="M7 7l10 10M17 7L7 17"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** En el celular, cada fila se desliza de lado en vez de partirse en varias líneas. */
const FILA =
  "-mx-4 flex items-center overflow-x-auto px-4 py-1 [scrollbar-width:none] md:-mx-1 md:px-1 lg:overflow-visible";

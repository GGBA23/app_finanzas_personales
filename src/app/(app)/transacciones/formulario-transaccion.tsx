"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { crearTransaccion, type EstadoTransaccion } from "./acciones";
import { monedaDeLlegada, validarTransaccion } from "@/lib/validaciones";
import { paraInputDateTime, simbolo, tipoCambioLegible } from "@/lib/formato";
import {
  MONEDAS_TARJETA,
  otraMonedaTarjeta,
  type Categoria,
  type Cuenta,
  type Moneda,
  type TipoTransaccion,
} from "@/lib/tipos";
import type { DescripcionUsada } from "@/lib/datos";

const ESTADO_INICIAL: EstadoTransaccion = {
  ok: false,
  errores: [],
  advertencia: null,
};

const TIPOS: {
  valor: TipoTransaccion;
  etiqueta: string;
  activo: string;
}[] = [
  { valor: "gasto", etiqueta: "Gasto", activo: "border-gasto bg-gasto text-white" },
  { valor: "ingreso", etiqueta: "Ingreso", activo: "border-ingreso bg-ingreso text-white" },
  {
    valor: "transferencia",
    etiqueta: "Transferencia",
    activo: "opcion-activa",
  },
];

export function FormularioTransaccion({
  cuentas,
  categorias,
  descripciones = [],
}: {
  cuentas: Cuenta[];
  categorias: Categoria[];
  descripciones?: DescripcionUsada[];
}) {
  const router = useRouter();
  const [estado, accion, enviando] = useActionState(
    crearTransaccion,
    ESTADO_INICIAL,
  );

  const activas = useMemo(() => cuentas.filter((c) => c.activa), [cuentas]);
  const [tipo, setTipo] = useState<TipoTransaccion>("gasto");
  const [cuentaId, setCuentaId] = useState<number | null>(
    activas.find((c) => c.tipo !== "tarjeta_credito")?.id ?? activas[0]?.id ?? null,
  );
  const [destinoId, setDestinoId] = useState<number | null>(null);
  const [categoriaId, setCategoriaId] = useState<number | null>(null);
  const [monto, setMonto] = useState("");
  const [recibido, setRecibido] = useState("");
  // Tarjeta bimoneda: moneda del consumo y deuda que se paga (null = la de la tarjeta / la que sale).
  const [monedaConsumo, setMonedaConsumo] = useState<Moneda | null>(null);
  const [monedaDeuda, setMonedaDeuda] = useState<Moneda | null>(null);
  const [fecha, setFecha] = useState(() => paraInputDateTime());
  const [descripcion, setDescripcion] = useState("");
  const [intentado, setIntentado] = useState(false);

  const origen = activas.find((c) => c.id === cuentaId) ?? null;
  const destino = activas.find((c) => c.id === destinoId) ?? null;
  const esTransferencia = tipo === "transferencia";
  const consumoEnTarjeta = tipo === "gasto" && origen?.tipo === "tarjeta_credito";
  const monedaMonto: Moneda | null = consumoEnTarjeta
    ? (monedaConsumo ?? origen.moneda)
    : (origen?.moneda ?? null);
  const pagoDeTarjeta = esTransferencia && destino?.tipo === "tarjeta_credito";
  // Por defecto se paga la deuda en la moneda que sale (cuenta en dólares → deuda en dólares).
  const deudaPagada: Moneda | null = pagoDeTarjeta
    ? (monedaDeuda ??
      (origen && MONEDAS_TARJETA.includes(origen.moneda) ? origen.moneda : destino.moneda))
    : null;
  const llegada = destino ? monedaDeLlegada(destino, deudaPagada) : null;
  const cruzaMonedas = esTransferencia && !!origen && !!destino && origen.moneda !== llegada;

  const montoNum = monto.trim() === "" ? null : Number(monto);
  const recibidoNum = recibido.trim() === "" ? null : Number(recibido);
  // Se pide lo que llegó (o cuánto bajó la deuda) y de ahí sale el tipo de cambio.
  const tcNum = montoNum && recibidoNum ? recibidoNum / montoNum : null;

  // Origen/destino válidos según el tipo: una tarjeta no puede originar
  // ingresos ni transferencias (las vistas de saldo no lo contemplan).
  const cuentasOrigen = useMemo(
    () =>
      activas.filter((c) => (tipo === "gasto" ? true : c.tipo !== "tarjeta_credito")),
    [activas, tipo],
  );

  // Al cambiar de tipo se limpia lo que deja de aplicar, en el mismo evento:
  // una categoría de gasto no sirve para un ingreso, y una tarjeta no puede
  // originar un ingreso ni una transferencia.
  function cambiarTipo(nuevo: TipoTransaccion) {
    setTipo(nuevo);
    setCategoriaId(null);
    if (nuevo !== "transferencia") setDestinoId(null);
    if (nuevo !== "gasto") {
      const validas = activas.filter((c) => c.tipo !== "tarjeta_credito");
      if (cuentaId && !validas.some((c) => c.id === cuentaId)) {
        setCuentaId(validas[0]?.id ?? null);
      }
    }
  }

  // Sugerencias: primero las usadas con la categoría elegida, luego el resto del mismo tipo.
  const sugerencias = useMemo(() => {
    const delTipo = descripciones.filter((d) => d.tipo === tipo);
    const primero = categoriaId ? delTipo.filter((d) => d.categoriaId === categoriaId) : [];
    const vistos = new Set<string>();
    return [...primero, ...delTipo]
      .map((d) => d.texto)
      .filter((t) => {
        const k = t.toLowerCase();
        if (vistos.has(k)) return false;
        vistos.add(k);
        return true;
      })
      .slice(0, 60);
  }, [descripciones, tipo, categoriaId]);

  // Si eliges una descripción conocida y aún no hay categoría, se propone la que usaste.
  function cambiarDescripcion(texto: string) {
    setDescripcion(texto);
    if (categoriaId || tipo === "transferencia") return;
    const k = texto.trim().toLowerCase();
    const usada = descripciones.find(
      (d) => d.tipo === tipo && d.categoriaId && d.texto.toLowerCase() === k,
    );
    if (usada) setCategoriaId(usada.categoriaId);
  }

  const categoriasDelTipo = categorias.filter(
    (c) => c.tipo === (tipo === "transferencia" ? "gasto" : tipo),
  );

  const { errores, advertencias } = validarTransaccion(
    {
      tipo,
      cuenta_id: cuentaId,
      cuenta_destino_id: esTransferencia ? destinoId : null,
      categoria_id: esTransferencia ? null : categoriaId,
      monto: montoNum,
      tipo_cambio: cruzaMonedas ? tcNum : null,
      fecha: fecha || null,
      moneda: monedaMonto,
      moneda_destino: deudaPagada,
    },
    activas,
  );

  const erroresVisibles = intentado ? errores : [];
  const erroresServidor = estado.errores ?? [];

  useEffect(() => {
    if (!estado.ok) return;
    const query = estado.advertencia
      ? `?aviso=${encodeURIComponent(estado.advertencia)}`
      : "";
    router.push(`/transacciones${query}` as "/transacciones");
    router.refresh();
  }, [estado, router]);

  if (activas.length === 0) {
    return (
      <div className="panel px-6 py-10 text-center">
        <h3 className="text-lg">Primero necesitas una cuenta</h3>
        <p className="mx-auto mt-2 max-w-sm text-sm text-suave">
          Un movimiento siempre sale o entra de alguna cuenta.
        </p>
        <Link href="/cuentas/nueva" className="btn-secundario mt-5 text-sm">
          Crear cuenta
        </Link>
      </div>
    );
  }

  return (
    <form
      action={accion}
      onSubmit={(e) => {
        setIntentado(true);
        if (errores.length > 0) e.preventDefault();
      }}
      className="space-y-5"
    >
      {/* Campos controlados que viajan al server action */}
      <input type="hidden" name="tipo" value={tipo} />
      <input type="hidden" name="cuenta_id" value={cuentaId ?? ""} />
      <input
        type="hidden"
        name="cuenta_destino_id"
        value={esTransferencia ? (destinoId ?? "") : ""}
      />
      <input
        type="hidden"
        name="categoria_id"
        value={esTransferencia ? "" : (categoriaId ?? "")}
      />
      <input type="hidden" name="tipo_cambio" value={cruzaMonedas && tcNum ? String(tcNum) : ""} />
      <input type="hidden" name="moneda" value={monedaMonto ?? ""} />
      <input type="hidden" name="moneda_destino" value={deudaPagada ?? ""} />

      <div className="grid grid-cols-3 gap-2">
        {TIPOS.map((t) => (
          <button
            key={t.valor}
            type="button"
            onClick={() => cambiarTipo(t.valor)}
            className={`rounded-xl border px-2 py-3 text-sm font-semibold transition ${
              tipo === t.valor
                ? t.activo
                : "opcion"
            }`}
          >
            {t.etiqueta}
          </button>
        ))}
      </div>

      <div className="panel p-5">
        <label className="etiqueta" htmlFor="monto">
          Monto {monedaMonto && <span className="text-tenue">· {monedaMonto}</span>}
        </label>
        <div className="flex items-baseline gap-2">
          <span className="font-display text-2xl text-tenue">
            {monedaMonto ? simbolo(monedaMonto) : ""}
          </span>
          <input
            id="monto"
            name="monto"
            type="number"
            step="0.01"
            min="0"
            inputMode="decimal"
            required
            value={monto}
            onChange={(e) => setMonto(e.target.value)}
            placeholder="0.00"
            className="cifra w-full border-none bg-transparent p-0 font-display text-4xl font-semibold text-marino outline-none placeholder:text-tenue"
          />
        </div>
      </div>

      <div className="panel space-y-5 p-5">
        <div>
          <label className="etiqueta" htmlFor="cuenta_id_select">
            {esTransferencia ? "Desde" : "Cuenta"}
          </label>
          <select
            id="cuenta_id_select"
            className="campo"
            value={cuentaId ?? ""}
            onChange={(e) => setCuentaId(Number(e.target.value) || null)}
          >
            <option value="" hidden>Elige una cuenta…</option>
            {cuentasOrigen.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre} ({c.moneda})
              </option>
            ))}
          </select>
          {consumoEnTarjeta && (
            <SelectorMoneda
              etiqueta="Moneda del consumo"
              opciones={[origen.moneda, otraMonedaTarjeta(origen.moneda)]}
              valor={monedaMonto!}
              onCambio={setMonedaConsumo}
              nota={
                monedaMonto !== origen.moneda
                  ? `Se suma a la deuda en ${nombreMoneda(monedaMonto!)} de la tarjeta.`
                  : null
              }
            />
          )}
        </div>

        {esTransferencia && (
          <div>
            <label className="etiqueta" htmlFor="destino_select">
              Hacia
            </label>
            <select
              id="destino_select"
              className="campo"
              value={destinoId ?? ""}
              onChange={(e) => {
                setDestinoId(Number(e.target.value) || null);
                setMonedaDeuda(null);
              }}
            >
              <option value="" hidden>Elige una cuenta…</option>
              {activas
                .filter((c) => c.id !== cuentaId)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre} ({c.moneda})
                    {c.tipo === "tarjeta_credito" ? " — pago de tarjeta" : ""}
                  </option>
                ))}
            </select>
            {pagoDeTarjeta && (
              <SelectorMoneda
                etiqueta="¿Qué deuda pagas?"
                opciones={[destino.moneda, otraMonedaTarjeta(destino.moneda)]}
                valor={deudaPagada!}
                onCambio={setMonedaDeuda}
                nota={
                  deudaPagada === destino.moneda
                    ? "Se registrará como pago de tarjeta: libera crédito disponible."
                    : `Se registrará como pago de la deuda en ${nombreMoneda(deudaPagada!)}.`
                }
              />
            )}
          </div>
        )}

        {cruzaMonedas && origen && destino && llegada && (
          <div>
            <label className="etiqueta" htmlFor="recibido">
              {pagoDeTarjeta
                ? `¿Cuánto bajó la deuda en ${nombreMoneda(llegada)}?`
                : `¿Cuánto llegó a ${destino.nombre}?`}{" "}
              <span className="text-tenue">· {llegada}</span>
            </label>
            <input
              id="recibido"
              type="number"
              step="0.01"
              min="0"
              inputMode="decimal"
              value={recibido}
              onChange={(e) => setRecibido(e.target.value)}
              placeholder="0.00"
              className="campo cifra"
            />
            <p className="mt-2 text-xs text-suave">
              {tcNum
                ? `Tipo de cambio: ${tipoCambioLegible(tcNum, origen.moneda, llegada)}`
                : pagoDeTarjeta
                  ? "Lo que figura como pagado en tu tarjeta. De ahí sale el tipo de cambio que te cobró el banco."
                  : "Lo que se acreditó en la cuenta de destino. De ahí sale el tipo de cambio."}
            </p>
          </div>
        )}

        {!esTransferencia && (
          <div>
            <label className="etiqueta" htmlFor="categoria_select">
              Categoría
            </label>
            <select
              id="categoria_select"
              className="campo"
              value={categoriaId ?? ""}
              onChange={(e) => setCategoriaId(Number(e.target.value) || null)}
            >
              <option value="" hidden>Elige una categoría…</option>
              {categoriasDelTipo.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="etiqueta" htmlFor="fecha">
            Fecha
          </label>
          <input
            id="fecha"
            name="fecha"
            type="datetime-local"
            required
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            className="campo cifra"
          />
        </div>

        <div>
          <label className="etiqueta" htmlFor="descripcion">
            Descripción <span className="text-tenue">· opcional</span>
          </label>
          <input
            id="descripcion"
            name="descripcion"
            maxLength={140}
            className="campo"
            placeholder="Almuerzo con Ana"
            list="descripciones-usadas"
            autoComplete="off"
            value={descripcion}
            onChange={(e) => cambiarDescripcion(e.target.value)}
          />
          <datalist id="descripciones-usadas">
            {sugerencias.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
        </div>
      </div>

      {advertencias.length > 0 && (
        <ul className="aviso">
          {advertencias.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
      )}

      {[...erroresVisibles, ...erroresServidor].length > 0 && (
        <ul className="space-y-1 aviso-error">
          {[...new Set([...erroresVisibles, ...erroresServidor])].map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}

      <div className="flex gap-3">
        <Link href="/transacciones" className="btn-secundario flex-1">
          Cancelar
        </Link>
        <button type="submit" className="btn-primario flex-1" disabled={enviando}>
          {enviando ? "Guardando…" : "Registrar"}
        </button>
      </div>
    </form>
  );
}

function nombreMoneda(moneda: Moneda) {
  return moneda === "USD" ? "dólares" : moneda === "PEN" ? "soles" : "euros";
}

/** Dos botones para elegir la moneda en una tarjeta bimoneda. */
function SelectorMoneda({
  etiqueta,
  opciones,
  valor,
  onCambio,
  nota,
}: {
  etiqueta: string;
  opciones: Moneda[];
  valor: Moneda;
  onCambio: (m: Moneda) => void;
  nota: string | null;
}) {
  return (
    <div className="mt-3">
      <p className="etiqueta">{etiqueta}</p>
      <div className="grid grid-cols-2 gap-2">
        {opciones.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => onCambio(m)}
            aria-pressed={valor === m}
            className={`rounded-xl border px-2 py-2.5 text-sm font-semibold transition ${
              valor === m ? "opcion-activa" : "opcion"
            }`}
          >
            {simbolo(m)} · {nombreMoneda(m).replace(/^./, (c) => c.toUpperCase())}
          </button>
        ))}
      </div>
      {nota && <p className="mt-2 text-xs text-suave">{nota}</p>}
    </div>
  );
}

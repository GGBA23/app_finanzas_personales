"use client";

import { useActionState, useState } from "react";
import { confirmarEvento, descartarEvento, type EstadoRevision } from "./acciones";
import { money, fechaLarga, tipoCambioLegible } from "@/lib/formato";
import type { DatosCorreo } from "@/lib/correos/parser";
import { monedaDeLlegada } from "@/lib/validaciones";
import { MONEDAS_TARJETA, type Categoria, type Cuenta, type Moneda, type TipoTransaccion } from "@/lib/tipos";

const enMinuscula = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

const INICIAL: EstadoRevision = { ok: false, error: null, mensaje: null };

const ETIQUETA_FORMATO: Record<DatosCorreo["formato"], string> = {
  consumo_debito: "Consumo con tarjeta de débito",
  consumo_credito: "Consumo con tarjeta de crédito",
  pago_servicio: "Pago de servicio",
  transferencia_terceros: "Transferencia a terceros",
  transferencia_propia: "Transferencia entre mis cuentas",
  pago_tarjeta: "Pago de tarjeta de crédito",
  yapeo: "Yapeo",
};

export type PropuestaCliente = {
  tipo: TipoTransaccion;
  cuentaId: number | null;
  destinoId: number | null;
  categoriaId: number | null;
  origenResuelto: boolean;
  destinoResuelto: boolean;
  origenTexto: string;
  destinoTexto: string | null;
  casaDeCambio: string | null;
  /** Descripción que se usa si el campo queda vacío. */
  descripcion: string | null;
};

export function FormularioRevision({
  eventoId,
  datos,
  motivo,
  propuesta,
  cuentas,
  categorias,
}: {
  eventoId: number;
  datos: DatosCorreo;
  motivo: string | null;
  propuesta: PropuestaCliente;
  cuentas: Cuenta[];
  categorias: Categoria[];
}) {
  const [estado, accion, enviando] = useActionState(confirmarEvento, INICIAL);
  const [tipo, setTipo] = useState<TipoTransaccion>(propuesta.tipo);
  const [cuentaId, setCuentaId] = useState(propuesta.cuentaId);
  const [destinoId, setDestinoId] = useState(propuesta.destinoId);
  const [recibido, setRecibido] = useState(datos.recibido ? String(datos.recibido) : "");

  const activas = cuentas.filter((c) => c.activa);
  // Lo pagado con tarjeta de crédito sale de la tarjeta; el resto, de una cuenta bancaria.
  const origenes = activas.filter((c) =>
    datos.origen.tipo === "tarjeta_credito"
      ? c.tipo === "tarjeta_credito"
      : c.tipo === "debito" || c.tipo === "ahorro",
  );
  const origen = activas.find((c) => c.id === cuentaId);
  const destino = activas.find((c) => c.id === destinoId);
  // Pago de tarjeta: se paga la deuda en la moneda que sale (igual que en el servidor).
  const monedaPago = datos.moneda as Moneda;
  const llegada = destino
    ? monedaDeLlegada(destino, MONEDAS_TARJETA.includes(monedaPago) ? monedaPago : null)
    : null;
  const cruzaMonedas = tipo === "transferencia" && origen && destino && origen.moneda !== llegada;
  const deudaEnOtraMoneda =
    tipo === "gasto" && origen?.tipo === "tarjeta_credito" && origen.moneda !== datos.moneda;
  const puedeElegirTipo = datos.formato === "transferencia_terceros";

  if (estado.ok) {
    return (
      <p className="px-5 py-4 text-sm text-ingreso" role="status">
        {estado.mensaje}
      </p>
    );
  }

  return (
    <div className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-medium text-marino">
            {datos.contraparte ?? ETIQUETA_FORMATO[datos.formato]}
          </p>
          <p className="text-xs text-suave">
            {propuesta.casaDeCambio ? "Cambio de moneda" : ETIQUETA_FORMATO[datos.formato]} ·{" "}
            {fechaLarga(datos.fecha)}
          </p>
        </div>
        <p className="cifra shrink-0 font-display text-xl font-semibold text-marino">
          {money(datos.monto, datos.moneda as Moneda)}
        </p>
      </div>

      {motivo && (
        <p className="mt-3 aviso py-2.5">
          {motivo}
        </p>
      )}

      <form action={accion} className="mt-4 space-y-4">
        <input type="hidden" name="evento_id" value={eventoId} />
        <input type="hidden" name="tipo" value={tipo} />

        {puedeElegirTipo && (
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Tipo de movimiento">
            {(
              [
                ["gasto", "Gasto a un tercero"],
                ["transferencia", "A una cuenta mía"],
              ] as const
            ).map(([valor, etiqueta]) => (
              <button
                key={valor}
                type="button"
                onClick={() => setTipo(valor)}
                aria-pressed={tipo === valor}
                className={`rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
                  tipo === valor
                    ? "opcion-activa"
                    : "opcion"
                }`}
              >
                {etiqueta}
              </button>
            ))}
          </div>
        )}

        <div>
          <label className="etiqueta" htmlFor={`origen-${eventoId}`}>
            {tipo === "transferencia" ? "Desde" : "Cuenta"} · {propuesta.origenTexto}
          </label>
          <select
            id={`origen-${eventoId}`}
            name="cuenta_id"
            value={cuentaId ?? ""}
            onChange={(e) => setCuentaId(Number(e.target.value) || null)}
            required
            className="campo"
          >
            <option value="" hidden>Elige la cuenta…</option>
            {origenes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre} ({c.moneda})
              </option>
            ))}
          </select>
          {!propuesta.origenResuelto && (
            <label className="mt-2 flex items-center gap-2 text-sm text-marino/80">
              <input type="checkbox" name="recordar_origen" defaultChecked className="accent-turquesa" />
              Asociar {enMinuscula(propuesta.origenTexto)} a esta cuenta
            </label>
          )}
        </div>

        {tipo === "transferencia" && (
          <div>
            <label className="etiqueta" htmlFor={`destino-${eventoId}`}>
              {propuesta.casaDeCambio
                ? "Hacia · tu cuenta donde llegó el cambio"
                : `Hacia${propuesta.destinoTexto ? ` · ${propuesta.destinoTexto}` : ""}`}
            </label>
            <select
              id={`destino-${eventoId}`}
              name="cuenta_destino_id"
              value={destinoId ?? ""}
              onChange={(e) => setDestinoId(Number(e.target.value) || null)}
              required
              className="campo"
            >
              <option value="" hidden>Elige la cuenta…</option>
              {activas
                .filter((c) => c.id !== cuentaId)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre} ({c.moneda})
                  </option>
                ))}
            </select>
            {/* La cuenta de destino de una casa de cambio es de ella, no tuya: no se asocia. */}
            {!propuesta.destinoResuelto && propuesta.destinoTexto && !propuesta.casaDeCambio && (
              <label className="mt-2 flex items-center gap-2 text-sm text-marino/80">
                <input type="checkbox" name="recordar_destino" defaultChecked className="accent-turquesa" />
                Asociar {enMinuscula(propuesta.destinoTexto)} a esa cuenta
              </label>
            )}
          </div>
        )}

        {cruzaMonedas && (
          <div>
            <label className="etiqueta" htmlFor={`recibido-${eventoId}`}>
              ¿Cuánto llegó a {destino!.nombre}? ({llegada})
            </label>
            <input
              id={`recibido-${eventoId}`}
              name="monto_recibido"
              type="number"
              step="0.01"
              min="0.01"
              required
              inputMode="decimal"
              value={recibido}
              onChange={(e) => setRecibido(e.target.value)}
              className="campo cifra"
            />
            {Number(recibido) > 0 && (
              <p className="cifra mt-1.5 text-xs text-suave">
                Tipo de cambio:{" "}
                {tipoCambioLegible(Number(recibido) / datos.monto, origen!.moneda, llegada!)}
              </p>
            )}
          </div>
        )}

        {deudaEnOtraMoneda && (
          <p className="text-xs text-suave">
            Se suma a la deuda en {datos.moneda === "USD" ? "dólares" : "soles"} de {origen!.nombre}.
          </p>
        )}

        {tipo === "gasto" && (
          <div>
            <label className="etiqueta" htmlFor={`categoria-${eventoId}`}>
              Categoría
            </label>
            <select
              id={`categoria-${eventoId}`}
              name="categoria_id"
              defaultValue={propuesta.categoriaId ?? ""}
              required
              className="campo"
            >
              <option value="" hidden>Elige una categoría…</option>
              {categorias
                .filter((c) => c.tipo === "gasto")
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
            </select>
            {datos.contraparte && !propuesta.categoriaId && (
              <div className="mt-2 space-y-2">
                <label className="flex items-center gap-2 text-sm text-marino/80">
                  <input type="checkbox" name="recordar_regla" defaultChecked className="accent-turquesa" />
                  Usar siempre esta categoría cuando el texto contenga:
                </label>
                <input
                  name="patron"
                  defaultValue={datos.contraparte}
                  aria-label="Texto de la regla"
                  className="campo text-sm"
                />
                <p className="text-xs text-tenue">
                  Puedes acortarlo: con &quot;OXXO&quot; aplica a todas las tiendas OXXO.
                </p>
              </div>
            )}
          </div>
        )}

        <div>
          <label className="etiqueta" htmlFor={`descripcion-${eventoId}`}>
            Descripción <span className="text-tenue">· opcional</span>
          </label>
          <input
            id={`descripcion-${eventoId}`}
            name="descripcion"
            maxLength={140}
            className="campo"
            placeholder={propuesta.descripcion ?? "Sin descripción"}
            list="descripciones-usadas"
            autoComplete="off"
          />
          {propuesta.descripcion && (
            <p className="mt-1.5 text-xs text-tenue">
              Si lo dejas vacío, queda &quot;{propuesta.descripcion}&quot;.
            </p>
          )}
        </div>

        {estado.error && (
          <p className="aviso-error">
            {estado.error}
          </p>
        )}

        <div className="flex gap-3">
          <button
            type="submit"
            formAction={descartarEvento}
            formNoValidate
            className="btn-secundario flex-1 text-sm"
          >
            Descartar
          </button>
          <button type="submit" className="btn-primario flex-1 text-sm" disabled={enviando}>
            {enviando ? "Registrando…" : "Registrar"}
          </button>
        </div>
      </form>
    </div>
  );
}

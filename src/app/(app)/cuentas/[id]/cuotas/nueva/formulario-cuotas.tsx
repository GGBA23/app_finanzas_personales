"use client";

import { startTransition, useActionState, useState } from "react";
import Link from "next/link";
import { money } from "@/lib/formato";
import {
  otraMonedaTarjeta,
  type Categoria,
  type Cuenta,
  type Moneda,
  type Transaccion,
} from "@/lib/tipos";
import { crearCompraCuotas, type EstadoCuotas } from "../acciones";

export type OpcionMes = { mes: string; texto: string };

const inicial: EstadoCuotas = { errores: [] };
const NOMBRE: Record<Moneda, string> = { PEN: "Soles", USD: "Dólares", EUR: "Euros" };

export function FormularioCuotas({
  cuenta,
  categorias,
  opciones,
  sugerido,
  movimiento,
}: {
  cuenta: Cuenta;
  categorias: Categoria[];
  opciones: OpcionMes[];
  sugerido: string;
  /** Gasto ya registrado por el total, que se pasa a cuotas. */
  movimiento:
    | (Pick<Transaccion, "id" | "descripcion" | "categoria_id" | "moneda"> & { monto: number })
    | null;
}) {
  const [estado, accion, enviando] = useActionState(crearCompraCuotas, inicial);
  const [moneda, setMoneda] = useState<Moneda>(movimiento?.moneda ?? cuenta.moneda);
  const [montoCuota, setMontoCuota] = useState("");
  const [actual, setActual] = useState(movimiento ? "1" : "");
  const [totalCuotas, setTotalCuotas] = useState("");
  const faltan = actual && totalCuotas ? Number(totalCuotas) - Number(actual) + 1 : 0;
  const total = Number(montoCuota) * faltan;

  return (
    <form
      // Con onSubmit y no action: si el servidor rechaza algo, lo escrito se conserva.
      onSubmit={(e) => {
        e.preventDefault();
        const datos = new FormData(e.currentTarget);
        startTransition(() => accion(datos));
      }}
      className="space-y-5"
    >
      <input type="hidden" name="cuenta_id" value={cuenta.id} />
      <input type="hidden" name="transaccion_id" value={movimiento?.id ?? ""} />
      <input type="hidden" name="moneda" value={moneda} />

      <p className="text-sm text-suave">
        {movimiento
          ? `Ya registraste esta compra por ${money(movimiento.monto, movimiento.moneda)}. Al pasarla a cuotas, cada mes contará solo su cuota.`
          : "Todas las cuotas que faltan suman a tu deuda, pero cada mes cuenta solo una como gasto. Si la compra ya está en tus movimientos, ábrela ahí y usa «Pasar a cuotas» para no contarla dos veces."}
      </p>

      <div className="panel space-y-5 p-5">
        <div>
          <label className="etiqueta" htmlFor="descripcion">
            ¿Qué compraste?
          </label>
          <input
            id="descripcion"
            name="descripcion"
            required
            maxLength={80}
            defaultValue={movimiento?.descripcion ?? ""}
            placeholder="Laptop"
            className="campo"
          />
        </div>

        <div>
          <label className="etiqueta" htmlFor="categoria_id">
            Categoría
          </label>
          <select
            id="categoria_id"
            name="categoria_id"
            required
            defaultValue={movimiento?.categoria_id ?? ""}
            className="campo"
          >
            <option value="" hidden>
              Elige una categoría…
            </option>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        </div>

        {!movimiento && (
          <fieldset>
            <legend className="etiqueta">Moneda</legend>
            <div className="grid grid-cols-2 gap-2">
              {[cuenta.moneda, otraMonedaTarjeta(cuenta.moneda)].map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={m === moneda}
                  onClick={() => setMoneda(m)}
                  className={`px-3 py-2.5 text-sm font-medium ${m === moneda ? "opcion-activa" : "opcion"}`}
                >
                  {NOMBRE[m]}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        <div>
          <label className="etiqueta" htmlFor="monto_cuota">
            Monto de la cuota
          </label>
          <input
            id="monto_cuota"
            name="monto_cuota"
            type="number"
            step="0.01"
            min="0.01"
            inputMode="decimal"
            required
            value={montoCuota}
            onChange={(e) => setMontoCuota(e.target.value)}
            placeholder="200.00"
            className="campo cifra"
          />
        </div>

        <div className={movimiento ? "" : "grid grid-cols-2 gap-3"}>
          {!movimiento && (
            <div>
              <label className="etiqueta" htmlFor="actual">
                Cuota que te toca
              </label>
              <input
                id="actual"
                name="actual"
                type="number"
                step="1"
                min="1"
                max={totalCuotas || 60}
                inputMode="numeric"
                required
                value={actual}
                onChange={(e) => setActual(e.target.value)}
                placeholder="7"
                className="campo cifra"
              />
            </div>
          )}
          <div>
            <label className="etiqueta" htmlFor="total">
              {movimiento ? "Número de cuotas" : "De un total de"}
            </label>
            <input
              id="total"
              name="total"
              type="number"
              step="1"
              min="1"
              max="60"
              inputMode="numeric"
              required
              value={totalCuotas}
              onChange={(e) => setTotalCuotas(e.target.value)}
              placeholder="18"
              className="campo cifra"
            />
          </div>
        </div>

        <div>
          <label className="etiqueta" htmlFor="primera_cuota">
            {movimiento
              ? "¿En qué pago te cobran la primera?"
              : "¿En qué pago te cobran esa cuota?"}
          </label>
          <select
            id="primera_cuota"
            name="primera_cuota"
            required
            defaultValue={sugerido}
            className="campo"
          >
            {opciones.map((o) => (
              <option key={o.mes} value={o.mes}>
                {o.texto}
              </option>
            ))}
          </select>
          <p className="mt-2 text-xs text-tenue">
            Está en tu estado de cuenta: «07/18» es la 7 de un total de 18. Pon el monto de la cuota
            con intereses, tal como te la cobran.
          </p>
        </div>

        {total > 0 && (
          <p className="aviso">
            {movimiento
              ? `Tu deuda por esta compra pasa de ${money(movimiento.monto, moneda)} a ${money(total, moneda)}.`
              : `${faltan === 1 ? "Falta 1 cuota" : `Faltan ${faltan} cuotas`}: se suman ${money(total, moneda)} a tu deuda.`}
          </p>
        )}
      </div>

      {estado.errores.length > 0 && (
        <ul className="aviso-error space-y-1" role="alert">
          {estado.errores.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}

      <div className="flex gap-3">
        <Link href={`/cuentas/${cuenta.id}`} className="btn-secundario flex-1">
          Cancelar
        </Link>
        <button type="submit" className="btn-primario flex-1" disabled={enviando}>
          {enviando ? "Guardando…" : "Guardar cuotas"}
        </button>
      </div>
    </form>
  );
}

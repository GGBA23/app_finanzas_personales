"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { crearCuenta, type EstadoCuenta } from "./acciones";
import { MONEDAS, TIPOS_CUENTA, type TipoCuenta } from "@/lib/tipos";
import { NumerosAsociados } from "./numeros-asociados";

const inicial: EstadoCuenta = { error: null };

export function FormularioCuenta() {
  const [estado, accion, enviando] = useActionState(crearCuenta, inicial);
  const [tipo, setTipo] = useState<TipoCuenta>("debito");
  const esTarjeta = tipo === "tarjeta_credito";

  return (
    <form action={accion} className="space-y-5">
      <div className="panel space-y-5 p-5">
        <div>
          <label className="etiqueta" htmlFor="nombre">
            Nombre
          </label>
          <input
            id="nombre"
            name="nombre"
            required
            maxLength={80}
            className="campo"
            placeholder="BCP Soles"
          />
        </div>

        <div>
          <span className="etiqueta">Tipo</span>
          <div className="grid grid-cols-2 gap-2">
            {TIPOS_CUENTA.map((t) => (
              <label
                key={t.valor}
                className={`cursor-pointer rounded-xl border px-3.5 py-3 text-sm font-medium transition ${
                  tipo === t.valor
                    ? "border-ambar-500/60 bg-ambar-500/10 text-ambar-300"
                    : "border-white/10 bg-tinta-850 text-niebla-300 hover:bg-white/5"
                }`}
              >
                <input
                  type="radio"
                  name="tipo"
                  value={t.valor}
                  checked={tipo === t.valor}
                  onChange={() => setTipo(t.valor)}
                  className="sr-only"
                />
                {t.etiqueta}
              </label>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="etiqueta" htmlFor="moneda">
              Moneda
            </label>
            <select id="moneda" name="moneda" className="campo" defaultValue="PEN">
              {MONEDAS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          {!esTarjeta && (
            <div>
              <label className="etiqueta" htmlFor="saldo_inicial">
                Saldo inicial
              </label>
              <input
                id="saldo_inicial"
                name="saldo_inicial"
                type="number"
                step="0.01"
                inputMode="decimal"
                defaultValue="0"
                className="campo cifra"
              />
            </div>
          )}
        </div>

        {!esTarjeta ? (
          <p className="text-xs text-niebla-700">
            El saldo inicial es el único número que escribes a mano. Desde ahí,
            el saldo se calcula solo con tus movimientos.
          </p>
        ) : (
          <p className="text-xs text-niebla-700">
            Una tarjeta no lleva saldo inicial: su crédito disponible sale del
            límite menos los gastos, más los pagos que le hagas.
          </p>
        )}
      </div>

      {esTarjeta && (
        <div className="panel space-y-5 p-5">
          <h2 className="text-lg">Datos de la tarjeta</h2>

          <div>
            <label className="etiqueta" htmlFor="limite_credito">
              Límite de crédito
            </label>
            <input
              id="limite_credito"
              name="limite_credito"
              type="number"
              step="0.01"
              min="0.01"
              inputMode="decimal"
              required
              className="campo cifra"
              placeholder="10000.00"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="etiqueta" htmlFor="fecha_corte">
                Día de corte
              </label>
              <input
                id="fecha_corte"
                name="fecha_corte"
                type="number"
                min="1"
                max="31"
                inputMode="numeric"
                className="campo cifra"
                placeholder="15"
              />
            </div>
            <div>
              <label className="etiqueta" htmlFor="fecha_pago">
                Día de pago
              </label>
              <input
                id="fecha_pago"
                name="fecha_pago"
                type="number"
                min="1"
                max="31"
                inputMode="numeric"
                className="campo cifra"
                placeholder="5"
              />
            </div>
          </div>

          <p className="text-xs text-niebla-700">
            Por ahora estas fechas son solo referencia: el monto a pagar del
            ciclo no se calcula todavía.
          </p>
        </div>
      )}

      <NumerosAsociados key={tipo} tipoCuenta={tipo} />

      {estado.error && (
        <p className="rounded-xl border border-rosa-600/40 bg-rosa-600/10 px-3.5 py-3 text-sm text-rosa-400">
          {estado.error}
        </p>
      )}

      <div className="flex gap-3">
        <Link href="/cuentas" className="btn-secundario flex-1">
          Cancelar
        </Link>
        <button type="submit" className="btn-primario flex-1" disabled={enviando}>
          {enviando ? "Guardando…" : "Crear cuenta"}
        </button>
      </div>
    </form>
  );
}

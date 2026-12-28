"use client";

import { useActionState } from "react";
import Link from "next/link";
import { editarCuenta, type EstadoCuenta } from "../../acciones";
import type { Cuenta } from "@/lib/tipos";

const inicial: EstadoCuenta = { error: null };

export function FormularioEditar({ cuenta }: { cuenta: Cuenta }) {
  const [estado, accion, enviando] = useActionState(editarCuenta, inicial);
  const esTarjeta = cuenta.tipo === "tarjeta_credito";

  return (
    <form action={accion} className="space-y-5">
      <input type="hidden" name="cuenta_id" value={cuenta.id} />

      <div className="panel space-y-5 p-5">
        <div>
          <label className="etiqueta" htmlFor="nombre">
            Nombre
          </label>
          <input
            id="nombre"
            name="nombre"
            required
            maxLength={60}
            defaultValue={cuenta.nombre}
            className="campo"
          />
        </div>
        <p className="text-xs text-tenue">
          El tipo, la moneda y el saldo inicial no se editan: cambiarían tus movimientos ya
          registrados. Para cuadrar un saldo, registra un ajuste.
        </p>
      </div>

      {esTarjeta && (
        <div className="panel space-y-5 p-5">
          <h2 className="text-lg">Datos de la tarjeta</h2>

          <div>
            <label className="etiqueta" htmlFor="limite_credito">
              Límite de crédito <span className="text-tenue">· {cuenta.moneda}</span>
            </label>
            <input
              id="limite_credito"
              name="limite_credito"
              type="number"
              step="0.01"
              min="0.01"
              inputMode="decimal"
              required
              defaultValue={cuenta.limite_credito ?? ""}
              className="campo cifra"
            />
            <p className="mt-2 text-xs text-tenue">
              El disponible se recalcula con el nuevo límite; tus movimientos no cambian.
            </p>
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
                defaultValue={cuenta.fecha_corte ?? ""}
                className="campo cifra"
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
                defaultValue={cuenta.fecha_pago ?? ""}
                className="campo cifra"
              />
            </div>
          </div>
        </div>
      )}

      {estado.error && <p className="aviso-error">{estado.error}</p>}

      <div className="flex gap-3">
        <Link href={`/cuentas/${cuenta.id}`} className="btn-secundario flex-1">
          Cancelar
        </Link>
        <button type="submit" className="btn-primario flex-1" disabled={enviando}>
          {enviando ? "Guardando…" : "Guardar cambios"}
        </button>
      </div>
    </form>
  );
}

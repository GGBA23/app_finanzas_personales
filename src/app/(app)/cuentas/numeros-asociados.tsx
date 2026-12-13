"use client";

import { useState } from "react";
import {
  ETIQUETA_IDENTIFICADOR,
  identificadoresPermitidos,
  type TipoCuenta,
  type TipoIdentificador,
} from "@/lib/tipos";

type Fila = { clave: number; tipo: TipoIdentificador; digitos: string };

const AYUDA: Record<TipoIdentificador, string> = {
  cuenta: "Los últimos 4 dígitos del número de cuenta (aparece como **** 7310 en los correos).",
  tarjeta_debito: "Los últimos 4 dígitos impresos en la tarjeta de débito que descuenta de esta cuenta.",
  tarjeta_credito: "Los últimos 4 dígitos de la tarjeta (y de las adicionales, si tienes).",
};

/**
 * Campos "ident_tipo" / "ident_digitos" que lee crearCuenta.
 * Se monta con key={tipoCuenta}: al cambiar el tipo, vuelve a empezar.
 */
export function NumerosAsociados({ tipoCuenta }: { tipoCuenta: TipoCuenta }) {
  const permitidos = identificadoresPermitidos(tipoCuenta);
  const [filas, setFilas] = useState<Fila[]>(() =>
    permitidos.map((tipo, i) => ({ clave: i, tipo, digitos: "" })),
  );

  if (permitidos.length === 0) return null;

  const actualizar = (clave: number, cambio: Partial<Fila>) =>
    setFilas((fs) => fs.map((f) => (f.clave === clave ? { ...f, ...cambio } : f)));

  return (
    <div className="panel space-y-4 p-5">
      <div>
        <h2 className="text-lg">Números asociados</h2>
        <p className="mt-1 text-xs text-niebla-500">
          Con estos números, los correos del banco se registran solos en esta
          cuenta. Puedes dejarlos vacíos y agregarlos después.
        </p>
      </div>

      {filas.map((f) => (
        <div key={f.clave}>
          <div className="flex gap-2">
            {permitidos.length > 1 ? (
              <select
                name="ident_tipo"
                value={f.tipo}
                onChange={(e) =>
                  actualizar(f.clave, { tipo: e.target.value as TipoIdentificador })
                }
                className="campo flex-1"
                aria-label="Tipo de número"
              >
                {permitidos.map((t) => (
                  <option key={t} value={t}>
                    {ETIQUETA_IDENTIFICADOR[t]}
                  </option>
                ))}
              </select>
            ) : (
              <>
                <input type="hidden" name="ident_tipo" value={f.tipo} />
                <span className="campo flex-1 text-niebla-300">
                  {ETIQUETA_IDENTIFICADOR[f.tipo]}
                </span>
              </>
            )}

            <div className="relative w-32 shrink-0">
              <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-niebla-700">
                ****
              </span>
              <input
                name="ident_digitos"
                value={f.digitos}
                onChange={(e) =>
                  actualizar(f.clave, {
                    digitos: e.target.value.replace(/\D/g, "").slice(0, 4),
                  })
                }
                inputMode="numeric"
                pattern="\d{4}"
                maxLength={4}
                placeholder="1234"
                aria-label={`Últimos 4 dígitos de ${ETIQUETA_IDENTIFICADOR[f.tipo].toLowerCase()}`}
                className="campo cifra pl-12"
              />
            </div>

            {filas.length > 1 && (
              <button
                type="button"
                onClick={() => setFilas((fs) => fs.filter((x) => x.clave !== f.clave))}
                aria-label="Quitar este número"
                className="rounded-lg px-2 text-niebla-700 hover:text-rosa-400"
              >
                ✕
              </button>
            )}
          </div>
          <p className="mt-1.5 text-xs text-niebla-700">{AYUDA[f.tipo]}</p>
        </div>
      ))}

      <button
        type="button"
        onClick={() =>
          setFilas((fs) => [
            ...fs,
            { clave: Math.max(0, ...fs.map((x) => x.clave)) + 1, tipo: permitidos.at(-1)!, digitos: "" },
          ])
        }
        className="btn-fantasma"
      >
        + Agregar otro número
      </button>
    </div>
  );
}

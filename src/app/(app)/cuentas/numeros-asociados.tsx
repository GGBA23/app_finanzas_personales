"use client";

import { useState } from "react";
import {
  ETIQUETA_IDENTIFICADOR,
  digitosDe,
  esTarjeta,
  identificadoresPermitidos,
  type Banco,
  type TipoCuenta,
  type TipoIdentificador,
} from "@/lib/tipos";
import { SelectorTarjeta } from "./selector-tarjeta";

export type Fila = { clave: number; tipo: TipoIdentificador; digitos: string; red: string };

const AYUDA: Record<TipoIdentificador, string> = {
  cuenta: "Los últimos 4 dígitos del número de cuenta (aparece como **** 7310 en los correos).",
  tarjeta_debito: "Los últimos 4 dígitos impresos en la tarjeta de débito que descuenta de esta cuenta.",
  tarjeta_credito: "Los últimos 4 dígitos de la tarjeta (y de las adicionales, si tienes).",
  yape: "Si yapeas desde esta cuenta: los últimos 3 dígitos de tu celular (en los correos de Yape sale como XXXXXXXXX123).",
};

/**
 * Campos "ident_tipo" / "ident_digitos" / "ident_red" que lee crearCuenta (uno de cada por fila).
 * Se monta con key={tipoCuenta + banco}: al cambiar el tipo o el banco, vuelve a empezar.
 */
export function filasIniciales(tipoCuenta: TipoCuenta): Fila[] {
  // Yape no sale de entrada (pocas cuentas lo usan): se agrega con "Agregar otro número".
  return identificadoresPermitidos(tipoCuenta)
    .filter((tipo) => tipo !== "yape")
    .map((tipo, i) => ({
    clave: i,
    tipo,
    digitos: "",
    red: "",
  }));
}

export function NumerosAsociados({
  tipoCuenta,
  banco,
  alCambiar,
}: {
  tipoCuenta: TipoCuenta;
  banco: Banco | null;
  /** Avisa cada cambio de las filas (para la vista previa de la tarjeta). */
  alCambiar?: (filas: Fila[]) => void;
}) {
  const permitidos = identificadoresPermitidos(tipoCuenta);
  const [filas, setFilasLocal] = useState<Fila[]>(() => filasIniciales(tipoCuenta));

  if (permitidos.length === 0) return null;

  const setFilas = (cambiar: (fs: Fila[]) => Fila[]) => {
    const nuevas = cambiar(filas);
    setFilasLocal(nuevas);
    alCambiar?.(nuevas);
  };

  const actualizar = (clave: number, cambio: Partial<Fila>) =>
    setFilas((fs) => fs.map((f) => (f.clave === clave ? { ...f, ...cambio } : f)));

  return (
    <div className="panel space-y-4 p-5">
      <div>
        <h2 className="text-lg">Números asociados</h2>
        <p className="mt-1 text-xs text-suave">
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
                onChange={(e) => {
                  const tipo = e.target.value as TipoIdentificador;
                  actualizar(f.clave, { tipo, digitos: f.digitos.slice(0, digitosDe(tipo)) });
                }}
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
                <span className="campo flex-1 text-marino/80">
                  {ETIQUETA_IDENTIFICADOR[f.tipo]}
                </span>
              </>
            )}

            <div className="relative w-32 shrink-0">
              <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-tenue">
                ****
              </span>
              <input
                name="ident_digitos"
                value={f.digitos}
                onChange={(e) =>
                  actualizar(f.clave, {
                    digitos: e.target.value.replace(/\D/g, "").slice(0, digitosDe(f.tipo)),
                  })
                }
                inputMode="numeric"
                pattern={`\\d{${digitosDe(f.tipo)}}`}
                maxLength={digitosDe(f.tipo)}
                placeholder={"1234".slice(0, digitosDe(f.tipo))}
                aria-label={`Últimos ${digitosDe(f.tipo)} dígitos de ${ETIQUETA_IDENTIFICADOR[f.tipo].toLowerCase()}`}
                className="campo cifra pl-12"
              />
            </div>

            {filas.length > 1 && (
              <button
                type="button"
                onClick={() => setFilas((fs) => fs.filter((x) => x.clave !== f.clave))}
                aria-label="Quitar este número"
                className="rounded-lg px-2 text-tenue hover:text-gasto"
              >
                ✕
              </button>
            )}
          </div>
          {esTarjeta(f.tipo) ? (
            <SelectorTarjeta
              name="ident_red"
              banco={banco}
              tipo={f.tipo}
              valor={f.red}
              alCambiar={(red) => actualizar(f.clave, { red })}
              className="campo mt-2"
            />
          ) : (
            <input type="hidden" name="ident_red" value="" />
          )}
          <p className="mt-1.5 text-xs text-tenue">{AYUDA[f.tipo]}</p>
        </div>
      ))}

      <button
        type="button"
        onClick={() =>
          setFilas((fs) => [
            ...fs,
            { clave: Math.max(0, ...fs.map((x) => x.clave)) + 1, tipo: permitidos.at(-1)!, digitos: "", red: "" },
          ])
        }
        className="btn-fantasma"
      >
        + Agregar otro número
      </button>
    </div>
  );
}

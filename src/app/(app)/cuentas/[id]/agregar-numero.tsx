"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { agregarIdentificador, type EstadoCuenta } from "../acciones";
import {
  ETIQUETA_IDENTIFICADOR,
  digitosDe,
  esTarjeta,
  type Banco,
  type TipoIdentificador,
} from "@/lib/tipos";
import { SelectorTarjeta } from "../selector-tarjeta";

const inicial: EstadoCuenta = { error: null };

export function AgregarNumero({
  cuentaId,
  banco,
  permitidos,
}: {
  cuentaId: number;
  banco: Banco | null;
  permitidos: TipoIdentificador[];
}) {
  const [estado, accion, enviando] = useActionState(agregarIdentificador, inicial);
  const form = useRef<HTMLFormElement>(null);
  const [tipo, setTipo] = useState<TipoIdentificador>(permitidos[0]);

  // Tras guardar con éxito, se limpia el campo para cargar otro.
  useEffect(() => {
    if (!enviando && estado.error === null) form.current?.reset();
  }, [estado, enviando]);

  return (
    <form ref={form} action={accion} className="space-y-3">
      <input type="hidden" name="cuenta_id" value={cuentaId} />
      <div className="flex gap-2">
        <select
          name="tipo"
          value={tipo}
          onChange={(e) => setTipo(e.target.value as TipoIdentificador)}
          className="campo flex-1"
          aria-label="Tipo de número"
        >
          {permitidos.map((t) => (
            <option key={t} value={t}>
              {ETIQUETA_IDENTIFICADOR[t]}
            </option>
          ))}
        </select>
        <div className="relative w-32 shrink-0">
          <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-tenue">
            ****
          </span>
          <input
            name="ultimos_digitos"
            required
            inputMode="numeric"
            pattern={`\\d{${digitosDe(tipo)}}`}
            maxLength={digitosDe(tipo)}
            placeholder={"1234".slice(0, digitosDe(tipo))}
            aria-label={`Últimos ${digitosDe(tipo)} dígitos`}
            className="campo cifra pl-12"
          />
        </div>
      </div>
      {esTarjeta(tipo) && <SelectorTarjeta key={tipo} name="red" banco={banco} tipo={tipo} />}
      {estado.error && (
        <p className="aviso-error">
          {estado.error}
        </p>
      )}
      <button type="submit" className="btn-secundario w-full text-sm" disabled={enviando}>
        {enviando ? "Guardando…" : "Asociar número"}
      </button>
    </form>
  );
}

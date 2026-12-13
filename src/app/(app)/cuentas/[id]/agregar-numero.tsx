"use client";

import { useActionState, useEffect, useRef } from "react";
import { agregarIdentificador, type EstadoCuenta } from "../acciones";
import { ETIQUETA_IDENTIFICADOR, type TipoIdentificador } from "@/lib/tipos";

const inicial: EstadoCuenta = { error: null };

export function AgregarNumero({
  cuentaId,
  permitidos,
}: {
  cuentaId: number;
  permitidos: TipoIdentificador[];
}) {
  const [estado, accion, enviando] = useActionState(agregarIdentificador, inicial);
  const form = useRef<HTMLFormElement>(null);

  // Tras guardar con éxito, se limpia el campo para cargar otro.
  useEffect(() => {
    if (!enviando && estado.error === null) form.current?.reset();
  }, [estado, enviando]);

  return (
    <form ref={form} action={accion} className="space-y-3">
      <input type="hidden" name="cuenta_id" value={cuentaId} />
      <div className="flex gap-2">
        <select name="tipo" className="campo flex-1" aria-label="Tipo de número">
          {permitidos.map((t) => (
            <option key={t} value={t}>
              {ETIQUETA_IDENTIFICADOR[t]}
            </option>
          ))}
        </select>
        <div className="relative w-32 shrink-0">
          <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-niebla-700">
            ****
          </span>
          <input
            name="ultimos_digitos"
            required
            inputMode="numeric"
            pattern="\d{4}"
            maxLength={4}
            placeholder="1234"
            aria-label="Últimos 4 dígitos"
            className="campo cifra pl-12"
          />
        </div>
      </div>
      {estado.error && (
        <p className="rounded-xl border border-rosa-600/40 bg-rosa-600/10 px-3.5 py-3 text-sm text-rosa-400">
          {estado.error}
        </p>
      )}
      <button type="submit" className="btn-secundario w-full text-sm" disabled={enviando}>
        {enviando ? "Guardando…" : "Asociar número"}
      </button>
    </form>
  );
}

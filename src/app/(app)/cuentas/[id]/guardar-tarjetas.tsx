"use client";

import { useActionState } from "react";
import { guardarTarjetas, type EstadoTarjetas } from "../acciones";

const inicial: EstadoTarjetas = { error: null, guardado: false };

/**
 * Formulario (vacío) al que apuntan los selectores de tarjeta de la lista con
 * `form={id}`; así cada fila conserva su propio botón "Quitar".
 */
export function GuardarTarjetas({ id, cuentaId }: { id: string; cuentaId: number }) {
  const [estado, accion, enviando] = useActionState(guardarTarjetas, inicial);

  return (
    <form id={id} action={accion} className="flex items-center justify-end gap-3 px-4 py-3">
      <input type="hidden" name="cuenta_id" value={cuentaId} />
      {estado.error ? (
        <p className="aviso-error mr-auto py-2">{estado.error}</p>
      ) : (
        estado.guardado &&
        !enviando && (
          <p className="mr-auto text-sm font-medium text-ingreso" role="status">
            Cambios guardados
          </p>
        )
      )}
      <button type="submit" className="btn-primario px-5 py-2 text-sm" disabled={enviando}>
        {enviando ? "Guardando…" : "Guardar"}
      </button>
    </form>
  );
}

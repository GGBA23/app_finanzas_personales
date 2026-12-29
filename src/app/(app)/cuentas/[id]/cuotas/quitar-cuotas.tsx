"use client";

import { eliminarCompraCuotas } from "./acciones";

export function QuitarCuotas({
  id,
  cuentaId,
  descripcion,
  vuelveAGasto,
}: {
  id: number;
  cuentaId: number;
  descripcion: string;
  vuelveAGasto: boolean;
}) {
  const aviso = vuelveAGasto
    ? `¿Quitar las cuotas de "${descripcion}"? La compra volverá a contar completa.`
    : `¿Quitar "${descripcion}"? Sus cuotas saldrán de tu deuda y de tus gastos, también las ya cobradas.`;

  return (
    <form
      action={eliminarCompraCuotas}
      onSubmit={(e) => {
        if (!window.confirm(aviso)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="cuenta_id" value={cuentaId} />
      <button
        type="submit"
        className="btn-fantasma text-xs"
        aria-label={`Quitar cuotas de ${descripcion}`}
      >
        Quitar
      </button>
    </form>
  );
}

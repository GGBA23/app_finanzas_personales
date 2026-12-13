/**
 * El saldo inicial de una cuenta es su saldo al momento de crearla: una operación
 * anterior ya está incluida en él y registrarla la contaría dos veces.
 * Devuelve el motivo si la propuesta toca una cuenta creada después de la operación.
 */
export function anteriorAlSaldoInicial(
  p: { cuentaId: number | null; destinoId: number | null; fecha: string },
  ctx: { cuentas: { id: number; nombre: string; creado_en: string }[] },
): string | null {
  const fecha = Date.parse(p.fecha);
  for (const id of [p.cuentaId, p.destinoId]) {
    const c = ctx.cuentas.find((x) => x.id === id);
    if (c && fecha < Date.parse(c.creado_en)) {
      return `Anterior al saldo inicial de ${c.nombre}: esta operación ya está incluida en él.`;
    }
  }
  return null;
}

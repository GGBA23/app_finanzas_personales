import { notFound } from "next/navigation";
import { obtenerCreditoDeCuenta, obtenerCuenta } from "@/lib/datos";
import { saldo } from "@/lib/formato";
import { saldosOcultos } from "@/lib/privacidad";
import { EnlaceVolver } from "@/components/enlace-volver";
import { FormularioEditar } from "./formulario-editar";

export const dynamic = "force-dynamic";

export default async function EditarCuenta({ params }: PageProps<"/cuentas/[id]/editar">) {
  const { id } = await params;
  const cuentaId = Number(id);
  if (!Number.isInteger(cuentaId)) notFound();

  const cuenta = await obtenerCuenta(cuentaId);
  if (!cuenta) notFound();

  const [credito, oculto] = await Promise.all([
    cuenta.tipo === "tarjeta_credito" ? obtenerCreditoDeCuenta(cuentaId) : null,
    saldosOcultos(),
  ]);
  const deudaHoy =
    credito?.deuda === undefined
      ? null
      : [
          saldo(Number(credito.deuda), cuenta.moneda, oculto),
          credito.moneda_secundaria &&
            saldo(Number(credito.deuda_secundaria), credito.moneda_secundaria, oculto),
        ]
          .filter(Boolean)
          .join(" y ");

  return (
    <>
      <header className="mb-7">
        <EnlaceVolver href={`/cuentas/${cuenta.id}`}>{cuenta.nombre}</EnlaceVolver>
        <h1 className="mt-1 text-3xl">Editar cuenta</h1>
      </header>

      <FormularioEditar cuenta={cuenta} deudaHoy={deudaHoy} />
    </>
  );
}

import { notFound } from "next/navigation";
import { obtenerCuenta } from "@/lib/datos";
import { EnlaceVolver } from "@/components/enlace-volver";
import { FormularioEditar } from "./formulario-editar";

export const dynamic = "force-dynamic";

export default async function EditarCuenta({ params }: PageProps<"/cuentas/[id]/editar">) {
  const { id } = await params;
  const cuentaId = Number(id);
  if (!Number.isInteger(cuentaId)) notFound();

  const cuenta = await obtenerCuenta(cuentaId);
  if (!cuenta) notFound();

  return (
    <>
      <header className="mb-7">
        <EnlaceVolver href={`/cuentas/${cuenta.id}`}>{cuenta.nombre}</EnlaceVolver>
        <h1 className="mt-1 text-3xl">Editar cuenta</h1>
      </header>

      <FormularioEditar cuenta={cuenta} />
    </>
  );
}

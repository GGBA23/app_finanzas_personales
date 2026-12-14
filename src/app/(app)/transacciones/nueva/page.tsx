import { EnlaceVolver } from "@/components/enlace-volver";
import { obtenerCategorias, obtenerCuentas, obtenerDescripcionesUsadas } from "@/lib/datos";
import { FormularioTransaccion } from "../formulario-transaccion";

export const dynamic = "force-dynamic";

export default async function NuevaTransaccion() {
  const [cuentas, categorias, descripciones] = await Promise.all([
    obtenerCuentas(),
    obtenerCategorias(),
    obtenerDescripcionesUsadas(),
  ]);

  return (
    <>
      <header className="mb-7">
        <EnlaceVolver href="/transacciones">Movimientos</EnlaceVolver>
        <h1 className="mt-1 text-3xl">Registrar</h1>
      </header>

      <FormularioTransaccion
        cuentas={cuentas}
        categorias={categorias}
        descripciones={descripciones}
      />
    </>
  );
}

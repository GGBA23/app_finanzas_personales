import Link from "next/link";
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
        <Link
          href="/transacciones"
          className="text-sm font-medium text-niebla-500 hover:text-niebla-300"
        >
          Movimientos
        </Link>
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

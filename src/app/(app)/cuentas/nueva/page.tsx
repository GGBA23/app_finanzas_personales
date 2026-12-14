import { EnlaceVolver } from "@/components/enlace-volver";
import { FormularioCuenta } from "../formulario-cuenta";

export default function NuevaCuenta() {
  return (
    <>
      <header className="mb-7">
        <EnlaceVolver href="/cuentas">Cuentas</EnlaceVolver>
        <h1 className="mt-1 text-3xl">Nueva cuenta</h1>
      </header>

      <FormularioCuenta />
    </>
  );
}

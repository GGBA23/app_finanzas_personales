import Link from "next/link";
import { FormularioCuenta } from "../formulario-cuenta";

export default function NuevaCuenta() {
  return (
    <>
      <header className="mb-7">
        <Link
          href="/cuentas"
          className="text-sm font-medium text-niebla-500 hover:text-niebla-300"
        >
          Cuentas
        </Link>
        <h1 className="mt-1 text-3xl">Nueva cuenta</h1>
      </header>

      <FormularioCuenta />
    </>
  );
}

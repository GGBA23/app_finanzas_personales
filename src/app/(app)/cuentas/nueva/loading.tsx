import { EnlaceVolver } from "@/components/enlace-volver";
import { Cargando, SiluetaFormulario } from "@/components/silueta";

export default function CargandoNuevaCuenta() {
  return (
    <Cargando>
      <header className="mb-7">
        <EnlaceVolver href="/cuentas">Cuentas</EnlaceVolver>
        <h1 className="mt-1 text-3xl">Nueva cuenta</h1>
      </header>
      <SiluetaFormulario campos={4} />
    </Cargando>
  );
}

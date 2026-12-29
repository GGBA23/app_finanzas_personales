import { EnlaceVolver } from "@/components/enlace-volver";
import { Cargando, Silueta, SiluetaFormulario } from "@/components/silueta";

export default function CargandoRegistrar() {
  return (
    <Cargando>
      <header className="mb-7">
        <EnlaceVolver href="/transacciones">Movimientos</EnlaceVolver>
        <h1 className="mt-1 text-3xl">Registrar</h1>
      </header>

      <div className="space-y-5">
        <div className="grid grid-cols-3 gap-2">
          {[0, 1, 2].map((i) => (
            <Silueta key={i} radio="rounded-xl" className="h-11.5" />
          ))}
        </div>
        <div className="panel p-5">
          <Silueta className="h-4 w-20" />
          <Silueta className="mt-3 h-8 w-36" />
        </div>
        <SiluetaFormulario campos={4} />
      </div>
    </Cargando>
  );
}

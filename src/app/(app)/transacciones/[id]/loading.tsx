import { EnlaceVolver } from "@/components/enlace-volver";
import { Cargando, Silueta } from "@/components/silueta";

export default function CargandoMovimiento() {
  return (
    <Cargando>
      <header className="mb-6">
        <EnlaceVolver href="/transacciones">Movimientos</EnlaceVolver>
        <Silueta className="mt-2 h-8 w-52" />
        <Silueta className="mt-4 h-9 w-40" />
      </header>

      <div className="panel divide-y divide-fondo">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="flex justify-between gap-4 px-5 py-4">
            <Silueta className="h-4 w-20" />
            <Silueta className="h-4 w-36" />
          </div>
        ))}
      </div>
    </Cargando>
  );
}

import { Cargando, Silueta, SiluetaMovimientos } from "@/components/silueta";

export default function CargandoMovimientos() {
  return (
    <Cargando>
      <header className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-3">
        <h1 className="flex-1 text-3xl md:text-4xl">Movimientos</h1>
        <Silueta
          radio="rounded-full"
          className="order-last h-10.5 basis-full md:order-none md:basis-72"
        />
        <Silueta radio="rounded-full" className="h-11 w-32" />
      </header>

      <div className="mb-4 flex flex-col gap-3 py-1 lg:flex-row">
        <Silueta radio="rounded-full" className="h-9.5 w-80 max-w-full" />
        <Silueta radio="rounded-full" className="h-9.5 w-96 max-w-full" />
      </div>
      <div className="panel">
        <SiluetaMovimientos filas={14} />
      </div>
    </Cargando>
  );
}

import { Cargando, Silueta } from "@/components/silueta";

export default function CargandoResumen() {
  return (
    <Cargando>
      <div data-ancho className="@container">
        <header className="mb-5">
          <Silueta className="mt-0.5 mb-1 h-4 w-40" />
          <h1 className="mt-0.5 text-3xl md:text-4xl">Resumen</h1>
        </header>

        <div className="grid grid-cols-2 gap-3 @2xl:grid-cols-4 @5xl:grid-cols-12 @5xl:gap-4">
          {/* Dinero disponible */}
          <div className="col-span-2 rounded-bloque bg-marino p-5 @2xl:col-span-4 @5xl:col-span-5 @5xl:row-span-2 @5xl:row-start-1 @5xl:p-6">
            <Silueta sobreMarino className="h-5 w-40" />
            <Silueta sobreMarino className="mt-7 h-12 w-4/5 max-w-72" />
            <Silueta sobreMarino className="mt-3 h-5 w-44" />
            {[0, 1, 2].map((i) => (
              <Silueta key={i} sobreMarino className="mt-5 h-4 w-full" />
            ))}
          </div>

          {/* Tarjeta de crédito */}
          <div className="panel col-span-2 p-5 @5xl:col-span-4 @5xl:row-span-2 @5xl:row-start-1">
            <Silueta className="h-5 w-36" />
            <Silueta className="mt-5 h-9 w-52" />
            <Silueta className="mt-3 h-4 w-56" />
            {[0, 1, 2].map((i) => (
              <Silueta key={i} className="mt-5 h-4 w-full" />
            ))}
            <Silueta radio="rounded-full" className="mt-6 h-2 w-full" />
          </div>

          <SiluetaIndicador className="@5xl:col-span-3 @5xl:col-start-10 @5xl:row-start-1" />

          {/* Ritmo de gasto */}
          <div className="panel col-span-2 p-5 @5xl:col-span-5">
            <Silueta className="h-5 w-32" />
            <Silueta className="mt-4 h-7 w-40" />
            <Silueta radio="rounded-xl" className="mt-6 h-40 w-full" />
          </div>

          {/* En qué se fue */}
          <div className="panel col-span-2 p-5 @5xl:col-span-4">
            <Silueta className="h-5 w-32" />
            {["w-full", "w-4/5", "w-3/5", "w-2/5", "w-1/4"].map((ancho) => (
              <div key={ancho} className="mt-4">
                <Silueta className="h-4 w-24" />
                <Silueta radio="rounded-full" className={`mt-1.5 h-2 ${ancho}`} />
              </div>
            ))}
          </div>

          <SiluetaIndicador className="@5xl:col-span-3 @5xl:col-start-10 @5xl:row-start-2" />
          <SiluetaIndicador className="@5xl:col-span-3" />

          {/* Últimos movimientos */}
          <div className="panel col-span-2 px-5 py-4 @2xl:col-span-4 @5xl:col-span-12">
            <Silueta className="h-5 w-36" />
            <div className="mt-6 grid gap-x-10 gap-y-7 @5xl:grid-cols-3">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <Silueta key={i} className="h-4 w-full" />
              ))}
            </div>
          </div>
        </div>
      </div>
    </Cargando>
  );
}

/** Ahorro del mes, Meses cubiertos y Neto. */
function SiluetaIndicador({ className }: { className: string }) {
  return (
    <div className={`panel col-span-2 p-5 ${className}`}>
      <Silueta className="h-5 w-36" />
      <Silueta className="mt-4 h-8 w-4/5 max-w-44" />
      <Silueta className="mt-4 h-4 w-11/12" />
      <Silueta className="mt-2 h-4 w-3/4" />
    </div>
  );
}

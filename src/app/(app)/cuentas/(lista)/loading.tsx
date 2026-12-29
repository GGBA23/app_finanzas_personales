import { Cargando, Silueta } from "@/components/silueta";

export default function CargandoCuentas() {
  return (
    <Cargando>
      <header className="mb-7 flex items-end justify-between gap-4">
        <h1 className="text-3xl md:text-4xl">Cuentas</h1>
        <Silueta radio="rounded-full" className="h-11 w-28" />
      </header>

      <Silueta className="mb-3 h-7 w-44" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          // Misma proporción que TarjetaBanco
          <div
            key={i}
            className="flex aspect-[1.586] flex-col justify-between rounded-2xl bg-bloque p-5"
          >
            <Silueta className="h-5 w-32" />
            <Silueta className="h-7 w-10" />
            <div className="space-y-2">
              <Silueta className="h-3 w-12" />
              <Silueta className="h-6 w-28" />
            </div>
          </div>
        ))}
      </div>
    </Cargando>
  );
}

import { EnlaceVolver } from "@/components/enlace-volver";
import { Cargando, Silueta, SiluetaMovimientos } from "@/components/silueta";

export default function CargandoCuenta() {
  return (
    <Cargando>
      <div className="@container">
        <header className="mb-5">
          <EnlaceVolver href="/cuentas">Cuentas</EnlaceVolver>
          <div className="mt-1 flex h-11 items-center justify-between gap-3">
            <Silueta className="h-8 w-56" />
            <Silueta radio="rounded-full" className="h-11 w-24" />
          </div>
        </header>

        <div className="grid grid-cols-2 gap-3 @3xl:grid-cols-12 @3xl:gap-4">
          <div className="col-span-2 mx-auto w-full max-w-md @3xl:col-span-5 @3xl:max-w-none">
            {/* Misma proporción que la tarjeta */}
            <div className="flex aspect-[1.586] flex-col justify-between rounded-2xl bg-bloque p-6">
              <Silueta className="h-6 w-40" />
              <Silueta className="h-8 w-36" />
            </div>
          </div>
          <div className="panel col-span-2 flex flex-col p-5 @3xl:col-span-7">
            <Silueta className="h-4 w-24" />
            <Silueta className="mt-4 h-9 w-48" />
            <div className="mt-6 flex flex-1 flex-col justify-around gap-4">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex justify-between gap-3">
                  <Silueta className="h-4 w-32" />
                  <Silueta className="h-4 w-20" />
                </div>
              ))}
            </div>
          </div>
          <div className="panel col-span-2 @3xl:col-span-7 @3xl:col-start-6">
            <SiluetaMovimientos filas={5} />
          </div>
        </div>
      </div>
    </Cargando>
  );
}

import { Cargando, Silueta } from "@/components/silueta";

/** Lo habitual es que no haya nada pendiente: aviso y reglas plegadas. */
export default function CargandoRevisar() {
  return (
    <Cargando>
      <h1 className="mb-7 text-3xl md:text-4xl">Por revisar</h1>

      <div className="panel mb-4 flex flex-col items-center px-6 py-10">
        <Silueta className="h-6 w-36" />
        <Silueta className="mt-3 h-4 w-64" />
      </div>

      <div className="panel flex items-center justify-between px-5 py-4">
        <Silueta className="h-5 w-44" />
        <Silueta className="h-5 w-5" />
      </div>
    </Cargando>
  );
}

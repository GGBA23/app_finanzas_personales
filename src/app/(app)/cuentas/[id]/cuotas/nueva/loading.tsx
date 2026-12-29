import { Cargando, Silueta, SiluetaFormulario } from "@/components/silueta";

export default function CargandoCompraCuotas() {
  return (
    <Cargando>
      <header className="mb-7">
        <Silueta className="my-2 h-4 w-32" />
        <h1 className="mt-1 text-3xl">Compra en cuotas</h1>
      </header>
      <SiluetaFormulario campos={5} />
    </Cargando>
  );
}

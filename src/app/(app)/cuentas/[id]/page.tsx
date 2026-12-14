import Link from "next/link";
import { notFound } from "next/navigation";
import {
  obtenerCreditos,
  obtenerCuenta,
  obtenerIdentificadores,
  obtenerSaldos,
} from "@/lib/datos";
import { saldo } from "@/lib/formato";
import { saldosOcultos } from "@/lib/privacidad";
import { BotonSaldos } from "@/components/boton-saldos";
import {
  ETIQUETA_IDENTIFICADOR,
  ETIQUETA_TIPO_CUENTA,
  identificadoresPermitidos,
} from "@/lib/tipos";
import { eliminarIdentificador } from "../acciones";
import { AgregarNumero } from "./agregar-numero";

export const dynamic = "force-dynamic";

export default async function DetalleCuenta({ params }: PageProps<"/cuentas/[id]">) {
  const { id } = await params;
  const cuentaId = Number(id);
  if (!Number.isInteger(cuentaId)) notFound();

  const cuenta = await obtenerCuenta(cuentaId);
  if (!cuenta) notFound();

  const esTarjeta = cuenta.tipo === "tarjeta_credito";
  const oculto = await saldosOcultos();
  const [identificadores, saldos, creditos] = await Promise.all([
    obtenerIdentificadores(cuentaId),
    esTarjeta ? Promise.resolve([]) : obtenerSaldos(),
    esTarjeta ? obtenerCreditos() : Promise.resolve([]),
  ]);

  const valor = esTarjeta
    ? Number(creditos.find((c) => c.cuenta_id === cuentaId)?.credito_disponible ?? 0)
    : Number(saldos.find((s) => s.cuenta_id === cuentaId)?.saldo_actual ?? cuenta.saldo_inicial);
  const permitidos = identificadoresPermitidos(cuenta.tipo);

  return (
    <>
      <header className="mb-7">
        <Link href="/cuentas" className="text-sm font-medium text-niebla-500 hover:text-niebla-300">
          Cuentas
        </Link>
        <h1 className="mt-1 text-3xl">{cuenta.nombre}</h1>
        <p className="mt-1 text-sm text-niebla-500">
          {ETIQUETA_TIPO_CUENTA[cuenta.tipo]} · {cuenta.moneda}
          {!cuenta.activa && " · archivada"}
        </p>
      </header>

      <section className="panel mb-8 flex items-center justify-between gap-3 px-5 py-4">
        <span className="flex items-center gap-1 text-sm text-niebla-500">
          {esTarjeta ? "Crédito disponible" : "Saldo actual"}
          <BotonSaldos oculto={oculto} />
        </span>
        <span
          className={`cifra font-display text-3xl font-semibold ${
            !oculto && valor < 0 ? "text-rosa-400" : "text-niebla-100"
          }`}
        >
          {saldo(valor, cuenta.moneda, oculto)}
        </span>
      </section>

      {permitidos.length > 0 ? (
        <section>
          <h2 className="mb-1 text-xl">Números asociados</h2>
          <p className="mb-4 text-sm text-niebla-500">
            Los correos del banco que mencionen estos números se registran solos en esta cuenta.
          </p>

          {identificadores.length > 0 && (
            <ul className="panel mb-4 divide-y divide-white/6">
              {identificadores.map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-3 px-4 py-3.5">
                  <div>
                    <p className="cifra font-medium text-niebla-100">****{i.ultimos_digitos}</p>
                    <p className="text-xs text-niebla-500">
                      {ETIQUETA_IDENTIFICADOR[i.tipo]} · {i.banco}
                    </p>
                  </div>
                  <form action={eliminarIdentificador}>
                    <input type="hidden" name="id" value={i.id} />
                    <input type="hidden" name="cuenta_id" value={cuentaId} />
                    <button type="submit" className="btn-fantasma text-xs">
                      Quitar
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}

          <div className="panel p-5">
            <AgregarNumero cuentaId={cuentaId} permitidos={permitidos} />
          </div>
        </section>
      ) : (
        <p className="text-sm text-niebla-500">
          Las cuentas de efectivo no tienen números asociados.
        </p>
      )}
    </>
  );
}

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
  BANCOS,
  ETIQUETA_TIPO_CUENTA,
  esTarjeta as esNumeroDeTarjeta,
  valorTarjeta,
  identificadoresPermitidos,
} from "@/lib/tipos";
import { eliminarIdentificador } from "../acciones";
import { EnlaceVolver } from "@/components/enlace-volver";
import { IconoEditar } from "@/components/iconos";
import { GuardarTarjetas } from "./guardar-tarjetas";
import { SelectorTarjeta } from "../selector-tarjeta";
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

  const credito = creditos.find((c) => c.cuenta_id === cuentaId);
  const deudaOtra = Number(credito?.deuda_secundaria ?? 0);
  const valor = esTarjeta
    ? Number(credito?.credito_disponible ?? 0)
    : Number(saldos.find((s) => s.cuenta_id === cuentaId)?.saldo_actual ?? cuenta.saldo_inicial);
  const permitidos = identificadoresPermitidos(cuenta.tipo);
  const hayTarjetas = identificadores.some((i) => esNumeroDeTarjeta(i.tipo));
  // Cuentas de antes de la migración 05 (sin banco) son del BCP.
  const banco = cuenta.tipo === "efectivo" ? null : (cuenta.banco ?? "BCP");
  const nombreBanco = BANCOS.find((b) => b.valor === banco)?.etiqueta.split(" · ")[0];

  return (
    <>
      <header className="mb-7">
        <EnlaceVolver href="/cuentas">Cuentas</EnlaceVolver>
        <div className="mt-1 flex items-start justify-between gap-3">
          <h1 className="text-3xl">{cuenta.nombre}</h1>
          <Link href={`/cuentas/${cuenta.id}/editar`} className="btn-secundario shrink-0 text-sm">
            <IconoEditar className="h-4 w-4" />
            Editar
          </Link>
        </div>
        <p className="mt-1 text-sm text-suave">
          {ETIQUETA_TIPO_CUENTA[cuenta.tipo]} · {cuenta.moneda}
          {nombreBanco && ` · ${nombreBanco}`}
          {!cuenta.activa && " · archivada"}
        </p>
      </header>

      <section className="panel mb-8 flex items-center justify-between gap-3 px-5 py-4">
        <span className="flex items-center gap-1 text-sm text-suave">
          {esTarjeta ? "Crédito disponible" : "Saldo actual"}
          <BotonSaldos oculto={oculto} />
        </span>
        <span
          className={`cifra font-display text-3xl font-semibold ${
            !oculto && valor < 0 ? "text-gasto" : "text-marino"
          }`}
        >
          {saldo(valor, cuenta.moneda, oculto)}
        </span>
      </section>

      {esTarjeta && credito?.deuda !== undefined && (
        <section className="panel -mt-5 mb-8 space-y-2 px-5 py-4 text-sm">
          <p className="flex justify-between gap-3">
            <span className="text-suave">Deuda en {cuenta.moneda === "USD" ? "dólares" : "soles"}</span>
            <span className="cifra font-semibold text-marino">
              {saldo(Number(credito.deuda), cuenta.moneda, oculto)}
            </span>
          </p>
          {credito.moneda_secundaria && (
            <p className="flex justify-between gap-3">
              <span className="text-suave">
                Deuda en {credito.moneda_secundaria === "USD" ? "dólares" : "soles"}
              </span>
              <span className="cifra font-semibold text-marino">
                {saldo(deudaOtra, credito.moneda_secundaria, oculto)}
              </span>
            </p>
          )}
          {deudaOtra > 0 && (
            <p className="text-xs text-tenue">
              El disponible no descuenta la deuda en{" "}
              {credito.moneda_secundaria === "USD" ? "dólares" : "soles"}: el banco la convierte con
              su propio tipo de cambio. Tu disponible exacto está en la app del BCP.
            </p>
          )}
        </section>
      )}

      {permitidos.length > 0 ? (
        <section>
          <h2 className="mb-1 text-xl">Números asociados</h2>
          <p className="mb-4 text-sm text-suave">
            Los correos del banco que mencionen estos números se registran solos en esta cuenta.
          </p>

          {identificadores.length > 0 && (
            <div className="panel mb-4 overflow-hidden">
            <ul className="divide-y divide-fondo">
              {identificadores.map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-3 px-4 py-3.5">
                  <div>
                    <p className="cifra font-medium text-marino">
                      {i.tipo === "yape" ? "***" : "****"}
                      {i.ultimos_digitos}
                    </p>
                    <p className="text-xs text-suave">
                      {ETIQUETA_IDENTIFICADOR[i.tipo]} · {i.banco}
                    </p>
                  </div>
                  {esNumeroDeTarjeta(i.tipo) && (
                    <div className="ml-auto">
                      <input type="hidden" form="redes" name={`tipo_${i.id}`} value={i.tipo} />
                      <SelectorTarjeta
                        name={`red_${i.id}`}
                        banco={banco}
                        tipo={i.tipo}
                        valor={valorTarjeta(i)}
                        form="redes"
                        className="campo w-auto max-w-56 py-2 text-sm"
                      />
                    </div>
                  )}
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
            {hayTarjetas && (
              <div className="border-t border-fondo">
                <GuardarTarjetas id="redes" cuentaId={cuentaId} />
              </div>
            )}
            </div>
          )}

          <div className="panel p-5">
            <AgregarNumero cuentaId={cuentaId} banco={banco} permitidos={permitidos} />
          </div>
        </section>
      ) : (
        <p className="text-sm text-suave">
          Las cuentas de efectivo no tienen números asociados.
        </p>
      )}
    </>
  );
}

import Link from "next/link";
import {
  obtenerCreditos,
  obtenerCuentas,
  obtenerIdentificadores,
  obtenerSaldos,
} from "@/lib/datos";
import { saldosOcultos } from "@/lib/privacidad";
import { EN_MONEDA, ETIQUETA_TIPO_CUENTA, type Cuenta } from "@/lib/tipos";
import { BotonSaldos } from "@/components/boton-saldos";
import { EstadoVacio } from "@/components/estado-vacio";
import { IconoMas } from "@/components/iconos";
import { Plegable } from "@/components/plegable";
import { VisualCuenta, notaDeuda } from "@/components/visual-cuenta";

export const dynamic = "force-dynamic";

export default async function PaginaCuentas() {
  const oculto = await saldosOcultos();
  const [cuentas, saldos, creditos, identificadores] = await Promise.all([
    obtenerCuentas(),
    obtenerSaldos(),
    obtenerCreditos(),
    obtenerIdentificadores(),
  ]);

  const activas = cuentas.filter((c) => c.activa);
  const archivadas = cuentas.filter((c) => !c.activa);
  const disponibles = activas.filter((c) => c.tipo !== "tarjeta_credito");
  const tarjetas = activas.filter((c) => c.tipo === "tarjeta_credito");

  const tarjeta = (c: Cuenta) => {
    const credito = creditos.find((x) => x.cuenta_id === c.id);
    const valor =
      c.tipo === "tarjeta_credito"
        ? (credito?.credito_disponible ?? c.limite_credito ?? 0)
        : (saldos.find((s) => s.cuenta_id === c.id)?.saldo_actual ?? c.saldo_inicial);
    return (
      <li key={c.id} className="transition hover:-translate-y-0.5">
        <Link
          href={`/cuentas/${c.id}`}
          aria-label={`Ver ${c.nombre}`}
          className="block rounded-2xl focus-visible:ring-3 focus-visible:ring-turquesa"
        >
          <VisualCuenta
            cuenta={c}
            numeros={identificadores.filter((i) => i.cuenta_id === c.id)}
            oculto={oculto}
            valor={Number(valor)}
            nota={notaDeuda(credito, oculto)}
          />
        </Link>
      </li>
    );
  };

  return (
    <>
      <header className="mb-7 flex items-end justify-between gap-4">
        <h1 className="text-3xl md:text-4xl">Cuentas</h1>
        <div className="flex shrink-0 items-center gap-2">
          <BotonSaldos oculto={oculto} />
          <Link href="/cuentas/nueva" className="btn-primario text-sm">
            <IconoMas className="h-4 w-4" />
            Nueva
          </Link>
        </div>
      </header>

      {cuentas.length === 0 ? (
        <EstadoVacio
          titulo="Todavía no hay cuentas"
          detalle="Empieza por la cuenta donde tienes tu dinero del día a día."
          cta={{ href: "/cuentas/nueva", texto: "Crear cuenta" }}
        />
      ) : (
        <div className="animate-entrar space-y-8">
          {disponibles.length > 0 && (
            <section>
              <h2 className="mb-3 text-xl">Dinero disponible</h2>
              <ul className={REJILLA}>{disponibles.map(tarjeta)}</ul>
            </section>
          )}
          {tarjetas.length > 0 && (
            <section>
              <h2 className="mb-3 text-xl">Tarjetas de crédito</h2>
              <ul className={REJILLA}>{tarjetas.map(tarjeta)}</ul>
            </section>
          )}
          {archivadas.length > 0 && (
            <Plegable
              titulo={
                <h2 className="text-lg">
                  Archivadas{" "}
                  <span className="cifra text-sm font-normal text-suave">{archivadas.length}</span>
                </h2>
              }
            >
              <ul className="divide-y divide-fondo border-t border-fondo">
                {archivadas.map((c) => (
                  <li key={c.id}>
                    <Link
                      href={`/cuentas/${c.id}`}
                      className="flex items-baseline justify-between gap-3 px-5 py-3 text-sm transition hover:bg-marino/[0.03]"
                    >
                      <span className="min-w-0 truncate font-medium text-marino">{c.nombre}</span>
                      <span className="shrink-0 text-suave">
                        {ETIQUETA_TIPO_CUENTA[c.tipo]} {EN_MONEDA[c.moneda]}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Plegable>
          )}
        </div>
      )}
    </>
  );
}

const REJILLA = "grid gap-4 sm:grid-cols-2 lg:grid-cols-3";

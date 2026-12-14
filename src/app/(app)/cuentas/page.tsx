import Link from "next/link";
import {
  obtenerCreditos,
  obtenerCuentas,
  obtenerIdentificadores,
  obtenerSaldos,
} from "@/lib/datos";
import { money, saldo } from "@/lib/formato";
import { saldosOcultos } from "@/lib/privacidad";
import { BotonSaldos } from "@/components/boton-saldos";
import { ETIQUETA_TIPO_CUENTA, type Cuenta, type Identificador } from "@/lib/tipos";
import { EstadoVacio } from "@/components/estado-vacio";
import { IconoMas } from "@/components/iconos";
import { alternarActiva } from "./acciones";

export const dynamic = "force-dynamic";

export default async function PaginaCuentas() {
  const oculto = await saldosOcultos();
  const [cuentas, saldos, creditos, identificadores] = await Promise.all([
    obtenerCuentas(),
    obtenerSaldos(),
    obtenerCreditos(),
    obtenerIdentificadores(),
  ]);
  const numerosDe = (id: number) => identificadores.filter((i) => i.cuenta_id === id);

  const saldoPorId = new Map(saldos.map((s) => [s.cuenta_id, Number(s.saldo_actual)]));
  const creditoPorId = new Map(
    creditos.map((c) => [c.cuenta_id, Number(c.credito_disponible)]),
  );

  const activas = cuentas.filter((c) => c.activa);
  const archivadas = cuentas.filter((c) => !c.activa);

  const disponibles = activas.filter((c) => c.tipo !== "tarjeta_credito");
  const tarjetas = activas.filter((c) => c.tipo === "tarjeta_credito");

  return (
    <>
      <header className="mb-7 flex items-end justify-between gap-4">
        <div>
          <p className="text-sm text-niebla-500">
            {cuentas.length} {cuentas.length === 1 ? "cuenta" : "cuentas"}
          </p>
          <h1 className="mt-1 text-3xl md:text-4xl">Cuentas</h1>
        </div>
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
        <div className="space-y-8">
          {disponibles.length > 0 && (
            <Grupo titulo="Dinero disponible">
              {disponibles.map((c) => (
                <FilaCuenta
                  key={c.id}
                  cuenta={c}
                  numeros={numerosDe(c.id)}
                  oculto={oculto}
                  valor={saldoPorId.get(c.id) ?? Number(c.saldo_inicial)}
                  etiquetaValor="Saldo"
                />
              ))}
            </Grupo>
          )}

          {tarjetas.length > 0 && (
            <Grupo titulo="Tarjetas de crédito">
              {tarjetas.map((c) => (
                <FilaCuenta
                  key={c.id}
                  cuenta={c}
                  numeros={numerosDe(c.id)}
                  oculto={oculto}
                  valor={creditoPorId.get(c.id) ?? Number(c.limite_credito ?? 0)}
                  etiquetaValor="Disponible"
                />
              ))}
            </Grupo>
          )}

          {archivadas.length > 0 && (
            <Grupo titulo="Archivadas">
              {archivadas.map((c) => (
                <FilaCuenta
                  key={c.id}
                  cuenta={c}
                  numeros={numerosDe(c.id)}
                  oculto={oculto}
                  valor={null}
                  etiquetaValor=""
                />
              ))}
            </Grupo>
          )}
        </div>
      )}
    </>
  );
}

function Grupo({
  titulo,
  children,
}: {
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h2 className="mb-3 text-xl">{titulo}</h2>
      <ul className="panel divide-y divide-white/6">{children}</ul>
    </section>
  );
}

function FilaCuenta({
  cuenta,
  numeros,
  oculto,
  valor,
  etiquetaValor,
}: {
  cuenta: Cuenta;
  numeros: Identificador[];
  oculto: boolean;
  valor: number | null;
  etiquetaValor: string;
}) {
  const esTarjeta = cuenta.tipo === "tarjeta_credito";

  return (
    <li className="flex items-center gap-3 px-4 py-4">
      <div className="min-w-0 flex-1">
        <Link
          href={`/cuentas/${cuenta.id}`}
          className={`block truncate font-medium hover:text-ambar-300 ${
            cuenta.activa ? "text-niebla-100" : "text-niebla-700 line-through"
          }`}
        >
          {cuenta.nombre}
        </Link>
        <p className="mt-0.5 text-xs text-niebla-500">
          {ETIQUETA_TIPO_CUENTA[cuenta.tipo]} · {cuenta.moneda}
          {esTarjeta && cuenta.limite_credito
            ? ` · límite ${money(Number(cuenta.limite_credito), cuenta.moneda)}`
            : ""}
        </p>
        {numeros.length > 0 && (
          <p className="cifra mt-0.5 text-xs text-niebla-700">
            {numeros.map((n) => `****${n.ultimos_digitos}`).join(" · ")}
          </p>
        )}
        {esTarjeta && (cuenta.fecha_corte || cuenta.fecha_pago) && (
          <p className="mt-0.5 text-xs text-niebla-700">
            {cuenta.fecha_corte ? `Corte el ${cuenta.fecha_corte}` : ""}
            {cuenta.fecha_corte && cuenta.fecha_pago ? " · " : ""}
            {cuenta.fecha_pago ? `Pago el ${cuenta.fecha_pago}` : ""}
          </p>
        )}
      </div>

      {valor !== null && (
        <div className="shrink-0 text-right">
          <p className="text-xs text-niebla-500">{etiquetaValor}</p>
          <p
            className={`cifra font-semibold ${
              !oculto && valor < 0 ? "text-rosa-400" : "text-niebla-100"
            }`}
          >
            {saldo(valor, cuenta.moneda, oculto)}
          </p>
        </div>
      )}

      <form action={alternarActiva} className="shrink-0">
        <input type="hidden" name="id" value={cuenta.id} />
        <input type="hidden" name="activa" value={String(cuenta.activa)} />
        <button
          type="submit"
          className="btn-fantasma text-xs"
          title={
            cuenta.activa
              ? "Archivar: deja de aparecer en el resumen, sin borrar su historial"
              : "Reactivar cuenta"
          }
        >
          {cuenta.activa ? "Archivar" : "Reactivar"}
        </button>
      </form>
    </li>
  );
}

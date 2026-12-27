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
import { ETIQUETA_TIPO_CUENTA, textoNumero, type Cuenta, type Identificador } from "@/lib/tipos";
import { EstadoVacio } from "@/components/estado-vacio";
import { IconoMas } from "@/components/iconos";
import { TarjetaBanco, esCuentaBcp } from "@/components/tarjeta-banco";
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
  // Tarjeta bimoneda: la deuda en la otra moneda va aparte, sin convertir.
  const notaDeuda = (id: number) => {
    const c = creditos.find((x) => x.cuenta_id === id);
    const otra = Number(c?.deuda_secundaria ?? 0);
    if (!c?.moneda_secundaria || otra === 0) return null;
    const nombre = c.moneda_secundaria === "USD" ? "dólares" : "soles";
    return `Deuda en ${nombre}: ${saldo(otra, c.moneda_secundaria, oculto)}`;
  };

  const activas = cuentas.filter((c) => c.activa);
  const archivadas = cuentas.filter((c) => !c.activa);

  const disponibles = activas.filter((c) => c.tipo !== "tarjeta_credito");
  const tarjetas = activas.filter((c) => c.tipo === "tarjeta_credito");

  return (
    <>
      <header className="mb-7 flex items-end justify-between gap-4">
        <div>
          <p className="text-sm text-suave">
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
                <TarjetaCuenta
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
                <TarjetaCuenta
                  key={c.id}
                  cuenta={c}
                  numeros={numerosDe(c.id)}
                  oculto={oculto}
                  valor={creditoPorId.get(c.id) ?? Number(c.limite_credito ?? 0)}
                  etiquetaValor="Disponible"
                  nota={notaDeuda(c.id)}
                />
              ))}
            </Grupo>
          )}

          {archivadas.length > 0 && (
            <Grupo titulo="Archivadas">
              {archivadas.map((c) => (
                <TarjetaCuenta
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
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{children}</ul>
    </section>
  );
}

/** Colores de cada tarjeta: por moneda en dinero disponible, marino en crédito. */
const ESTILO = {
  PEN: { fondo: "bg-turquesa text-marino", suave: "text-marino/65", chip: "bg-marino/10 hover:bg-marino/15" },
  USD: { fondo: "bg-arena text-marino", suave: "text-arena-osc", chip: "bg-arena-osc/10 hover:bg-arena-osc/15" },
  EUR: { fondo: "bg-coral text-marino", suave: "text-coral-osc", chip: "bg-coral-osc/10 hover:bg-coral-osc/15" },
  credito: { fondo: "bg-marino text-fondo", suave: "text-fondo/60", chip: "bg-fondo/10 hover:bg-fondo/15" },
  archivada: { fondo: "bg-bloque text-tenue", suave: "text-tenue", chip: "bg-fondo hover:bg-borde" },
} as const;

function TarjetaCuenta({
  cuenta,
  numeros,
  oculto,
  valor,
  etiquetaValor,
  nota = null,
}: {
  cuenta: Cuenta;
  numeros: Identificador[];
  oculto: boolean;
  valor: number | null;
  etiquetaValor: string;
  /** Línea extra bajo el valor (deuda en la otra moneda de una tarjeta). */
  nota?: string | null;
}) {
  if (esCuentaBcp(cuenta, numeros)) {
    return (
      <li className="relative transition hover:-translate-y-0.5">
        <Link
          href={`/cuentas/${cuenta.id}`}
          aria-label={`Ver ${cuenta.nombre}`}
          className="block rounded-2xl focus-visible:ring-3 focus-visible:ring-turquesa"
        >
          <TarjetaBanco
            cuenta={cuenta}
            numeros={numeros}
            oculto={oculto}
            valor={valor}
            etiquetaValor={etiquetaValor}
            nota={nota}
          />
        </Link>
        <BotonArchivar cuenta={cuenta} className="btn-fantasma mt-1 ml-auto flex text-xs" />
      </li>
    );
  }

  const esTarjeta = cuenta.tipo === "tarjeta_credito";
  const estilo = !cuenta.activa
    ? ESTILO.archivada
    : esTarjeta
      ? ESTILO.credito
      : ESTILO[cuenta.moneda];

  const limite = Number(cuenta.limite_credito ?? 0);
  const usado =
    esTarjeta && valor !== null && limite > 0
      ? Math.min(100, Math.max(0, ((limite - valor) / limite) * 100))
      : null;
  const negativo = !oculto && valor !== null && valor < 0;

  const pie =
    numeros.length > 0
      ? numeros.map(textoNumero).join("  ")
      : esTarjeta && (cuenta.fecha_corte || cuenta.fecha_pago)
        ? [
            cuenta.fecha_corte && `Corte el ${cuenta.fecha_corte}`,
            cuenta.fecha_pago && `Pago el ${cuenta.fecha_pago}`,
          ]
            .filter(Boolean)
            .join(" · ")
        : "";

  return (
    <li
      className={`relative flex flex-col justify-between gap-4 rounded-bloque p-5 transition hover:-translate-y-0.5 ${
        valor !== null ? "min-h-48" : ""
      } ${estilo.fondo}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={`text-xs font-medium ${estilo.suave}`}>
            {ETIQUETA_TIPO_CUENTA[cuenta.tipo]}
          </p>
          {/* El enlace cubre toda la tarjeta; el botón de archivar queda por encima. */}
          <Link
            href={`/cuentas/${cuenta.id}`}
            className={`mt-0.5 block truncate text-lg font-bold tracking-tight after:absolute after:inset-0 after:rounded-bloque ${
              cuenta.activa ? "" : "line-through"
            }`}
          >
            {cuenta.nombre}
          </Link>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${estilo.chip}`}
        >
          {cuenta.moneda}
        </span>
      </div>

      {valor !== null && (
        <div>
          <p className={`text-xs ${estilo.suave}`}>{etiquetaValor}</p>
          <p
            className={`cifra text-2xl font-extrabold tracking-tight ${
              negativo
                ? esTarjeta
                  ? "text-gasto-claro"
                  : "inline-block rounded-lg bg-bloque px-2 text-gasto"
                : ""
            }`}
          >
            {saldo(valor, cuenta.moneda, oculto)}
          </p>
          {usado !== null && (
            <>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-fondo/15">
                <div
                  className={`h-full rounded-full ${
                    usado > 90 ? "bg-gasto-claro" : "bg-turquesa"
                  }`}
                  style={{ width: `${oculto ? 0 : usado}%` }}
                />
              </div>
              <p className={`cifra mt-1 text-xs ${estilo.suave}`}>
                de {money(limite, cuenta.moneda)}
              </p>
            </>
          )}
          {nota && <p className={`cifra mt-1 text-xs ${estilo.suave}`}>{nota}</p>}
        </div>
      )}

      <div className="flex items-center justify-between gap-3">
        <span className={`cifra truncate text-sm tracking-wide ${estilo.suave}`}>{pie}</span>
        <BotonArchivar
          cuenta={cuenta}
          className={`relative z-10 shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${estilo.chip}`}
        />
      </div>
    </li>
  );
}

function BotonArchivar({ cuenta, className }: { cuenta: Cuenta; className: string }) {
  return (
    <form action={alternarActiva} className="contents">
      <input type="hidden" name="id" value={cuenta.id} />
      <input type="hidden" name="activa" value={String(cuenta.activa)} />
      <button
        type="submit"
        className={className}
        title={
          cuenta.activa
            ? "Archivar: deja de aparecer en el resumen, sin borrar su historial"
            : "Reactivar cuenta"
        }
      >
        {cuenta.activa ? "Archivar" : "Reactivar"}
      </button>
    </form>
  );
}

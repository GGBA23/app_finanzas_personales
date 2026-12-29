import Link from "next/link";
import { notFound } from "next/navigation";
import {
  obtenerComprasCuotas,
  obtenerCreditos,
  obtenerCuenta,
  obtenerIdentificadores,
  obtenerMovimientosDesde,
  obtenerSaldos,
  obtenerTransacciones,
} from "@/lib/datos";
import { limiteDelDia, saldo } from "@/lib/formato";
import {
  cuotasDeCompra,
  diaLima,
  flujoDelMes,
  sinPasadosACuotas,
  sumarMeses,
  type Movimiento,
} from "@/lib/metricas";
import { saldosOcultos } from "@/lib/privacidad";
import { redDeTarjeta, type Cuenta } from "@/lib/tipos";
import { BloqueTarjeta } from "@/components/bloque-tarjeta";
import { Bloque, Cifra, EncabezadoBloque, Fila, Pregunta, Titulo } from "@/components/bloques";
import { BotonSaldos } from "@/components/boton-saldos";
import { EnlaceVolver } from "@/components/enlace-volver";
import { FilaCompacta } from "@/components/fila-transaccion";
import { IconoEditar } from "@/components/iconos";
import { VisualCuenta } from "@/components/visual-cuenta";
import { alternarActiva } from "../../acciones";
import { ListaCuotas } from "../cuotas/lista-cuotas";
import { NumerosCuenta } from "../numeros-cuenta";

export const dynamic = "force-dynamic";

export default async function DetalleCuenta({ params }: PageProps<"/cuentas/[id]">) {
  const { id } = await params;
  const cuentaId = Number(id);
  if (!Number.isInteger(cuentaId)) notFound();

  const cuenta = await obtenerCuenta(cuentaId);
  if (!cuenta) notFound();

  const esCredito = cuenta.tipo === "tarjeta_credito";
  const hoy = diaLima(new Date());
  // El ciclo de una tarjeta empieza el mes anterior; uno más de margen
  const desde = limiteDelDia(`${sumarMeses(hoy.slice(0, 7), -2)}-01`, "inicio");

  const oculto = await saldosOcultos();
  const [numeros, saldos, creditos, compras, movimientos, ultimos] = await Promise.all([
    obtenerIdentificadores(cuentaId),
    esCredito ? [] : obtenerSaldos(),
    esCredito ? obtenerCreditos() : [],
    esCredito ? obtenerComprasCuotas(cuentaId) : [],
    obtenerMovimientosDesde(desde),
    obtenerTransacciones({ cuentaId, porPagina: 8 }),
  ]);

  const credito = creditos.find((c) => c.cuenta_id === cuentaId);
  const valor = esCredito
    ? Number(credito?.credito_disponible ?? cuenta.limite_credito ?? 0)
    : Number(saldos.find((s) => s.cuenta_id === cuentaId)?.saldo_actual ?? cuenta.saldo_inicial);
  const red = redDeTarjeta(numeros, cuentaId);
  const cuotas = (compras ?? []).flatMap((c) => cuotasDeCompra(c, { ...cuenta, red }));
  // Cuentas de antes de la migración 05 (sin banco) son del BCP.
  const banco = cuenta.tipo === "efectivo" ? null : (cuenta.banco ?? "BCP");

  return (
    <div className="@container">
      <header className="mb-5">
        <EnlaceVolver href="/cuentas">Cuentas</EnlaceVolver>
        <div className="mt-1 flex items-center justify-between gap-3">
          <h1 className="min-w-0 text-3xl break-words">
            {cuenta.nombre}
            {!cuenta.activa && <span className="chip ml-3 align-middle">Archivada</span>}
          </h1>
          <div className="flex shrink-0 items-center gap-2">
            <BotonSaldos oculto={oculto} />
            <Link href={`/cuentas/${cuenta.id}/editar`} className="btn-secundario text-sm">
              <IconoEditar className="h-4 w-4" />
              Editar
            </Link>
          </div>
        </div>
      </header>

      {/* La tarjeta y lo que toca saber de ella; debajo, sus movimientos y lo que se configura */}
      <div className="animate-entrar grid grid-cols-2 gap-3 @3xl:grid-cols-12 @3xl:gap-4">
        <div className="col-span-2 mx-auto w-full max-w-md @3xl:col-span-5 @3xl:max-w-none">
          <VisualCuenta cuenta={cuenta} numeros={numeros} oculto={oculto} valor={valor} />
        </div>

        {esCredito ? (
          credito && (
            <BloqueTarjeta
              className="@3xl:col-span-7"
              conDibujo
              tarjeta={credito}
              cuenta={cuenta}
              red={red}
              movimientos={sinPasadosACuotas(movimientos, cuotas)}
              cuotas={cuotas}
              hoy={hoy}
              oculto={oculto}
            />
          )
        ) : (
          <EsteMes
            cuenta={cuenta}
            valor={valor}
            movimientos={movimientos}
            mes={hoy.slice(0, 7)}
            oculto={oculto}
          />
        )}

        <section className="panel col-span-2 self-start overflow-hidden @3xl:col-span-7 @3xl:col-start-6 @3xl:row-start-2">
          <EncabezadoBloque
            titulo="Últimos movimientos"
            href={`/transacciones?cuenta=${cuenta.id}`}
            enlace="Ver historial"
          />
          {ultimos.filas.length === 0 ? (
            <p className="px-5 pb-5 text-sm text-suave">Sin movimientos aún.</p>
          ) : (
            <ul className="divide-y divide-fondo border-t border-fondo">
              {ultimos.filas.map((t) => (
                <FilaCompacta key={t.id} t={t} cuentaId={cuenta.id} />
              ))}
            </ul>
          )}
        </section>

        <div className="col-span-2 space-y-3 @3xl:col-span-5 @3xl:col-start-1 @3xl:row-start-2 @3xl:space-y-4">
          {esCredito && (
            <ListaCuotas tarjeta={{ ...cuenta, red }} compras={compras} hoy={hoy} oculto={oculto} />
          )}
          <NumerosCuenta cuenta={cuenta} banco={banco} numeros={numeros} />
          <form action={alternarActiva}>
            <input type="hidden" name="id" value={cuenta.id} />
            <input type="hidden" name="activa" value={String(cuenta.activa)} />
            <button
              type="submit"
              className="btn-fantasma"
              title={
                cuenta.activa
                  ? "Deja de aparecer en el resumen, sin borrar su historial"
                  : undefined
              }
            >
              {cuenta.activa ? "Archivar cuenta" : "Reactivar cuenta"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

/** Cómo cambió el saldo en el mes: con cuánto empezó, qué entró y qué salió. */
function EsteMes({
  cuenta,
  valor,
  movimientos,
  mes,
  oculto,
}: {
  cuenta: Cuenta;
  valor: number;
  movimientos: Movimiento[];
  mes: string;
  oculto: boolean;
}) {
  const { entro, salio } = flujoDelMes(movimientos, cuenta, mes);
  const cambio = entro - salio;
  const monto = (n: number) => saldo(n, cuenta.moneda, oculto);

  return (
    <Bloque className="@3xl:col-span-7">
      <Titulo texto="Este mes">
        <Pregunta texto="¿Esta cuenta sube o baja?">
          Lo que entró menos lo que salió en el mes, contando tus transferencias.
        </Pregunta>
      </Titulo>
      <Cifra negativa={!oculto && cambio < 0}>
        {!oculto && cambio > 0 && "+"}
        {monto(cambio)}
      </Cifra>
      <dl className="mt-3 flex flex-1 flex-col divide-y divide-fondo border-t border-fondo text-sm">
        <Fila nombre="Al empezar el mes" valor={monto(valor - cambio)} />
        <Fila nombre="Entró" valor={monto(entro)} />
        <Fila nombre="Salió" valor={monto(salio)} />
      </dl>
    </Bloque>
  );
}

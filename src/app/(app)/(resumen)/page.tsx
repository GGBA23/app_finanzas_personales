import {
  contarPendientes,
  obtenerCategorias,
  obtenerComprasCuotas,
  obtenerCreditos,
  obtenerCuentas,
  obtenerIdentificadores,
  obtenerMovimientosDesde,
  obtenerPrimeraFecha,
  obtenerSaldos,
  obtenerTransacciones,
} from "@/lib/datos";
import { ZONA_HORARIA, limiteDelDia } from "@/lib/formato";
import { diaLima, sumarMeses } from "@/lib/metricas";
import { saldosOcultos } from "@/lib/privacidad";
import { BotonSaldos } from "@/components/boton-saldos";
import { EstadoVacio } from "@/components/estado-vacio";
import { MESES_TENDENCIA, VistaResumen } from "./vista-resumen";

export const dynamic = "force-dynamic";

export default async function Resumen() {
  const hoy = diaLima(new Date());
  const desde = limiteDelDia(`${sumarMeses(hoy.slice(0, 7), 1 - MESES_TENDENCIA)}-01`, "inicio");

  const oculto = await saldosOcultos();
  const [
    cuentas,
    saldos,
    creditos,
    identificadores,
    categorias,
    movimientos,
    compras,
    primeraFecha,
    ultimos,
    pendientes,
  ] = await Promise.all([
    obtenerCuentas(),
    obtenerSaldos(),
    obtenerCreditos(),
    obtenerIdentificadores(),
    obtenerCategorias(),
    obtenerMovimientosDesde(desde),
    obtenerComprasCuotas(),
    obtenerPrimeraFecha(),
    obtenerTransacciones({ porPagina: 6 }),
    contarPendientes(),
  ]);

  return (
    // @container: las columnas dependen del ancho libre, que cambia al contraer el menú
    <div data-ancho className="@container">
      <Encabezado oculto={oculto} />
      {cuentas.length === 0 ? (
        <EstadoVacio
          titulo="Todavía no hay cuentas"
          detalle="Crea tu primera cuenta con su saldo inicial. A partir de ahí, todo saldo se calcula solo con los movimientos que registres."
          cta={{ href: "/cuentas/nueva", texto: "Crear cuenta" }}
        />
      ) : (
        <VistaResumen
          hoy={hoy}
          oculto={oculto}
          cuentas={cuentas}
          saldos={saldos}
          creditos={creditos}
          identificadores={identificadores}
          categorias={categorias}
          movimientos={movimientos}
          compras={compras ?? []}
          primerDia={primeraFecha ? diaLima(primeraFecha) : null}
          ultimos={ultimos.filas}
          pendientes={pendientes}
        />
      )}
    </div>
  );
}

function Encabezado({ oculto }: { oculto: boolean }) {
  const hoy = new Intl.DateTimeFormat("es-PE", {
    timeZone: ZONA_HORARIA,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());

  return (
    <header className="mb-5 flex items-end justify-between gap-4">
      <div>
        <p className="text-sm text-suave first-letter:uppercase">{hoy}</p>
        <h1 className="mt-0.5 text-3xl md:text-4xl">Resumen</h1>
      </div>
      <BotonSaldos oculto={oculto} />
    </header>
  );
}

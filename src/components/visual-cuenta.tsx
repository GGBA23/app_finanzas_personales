import { saldo } from "@/lib/formato";
import {
  BANCOS,
  EN_MONEDA,
  ETIQUETA_TIPO_CUENTA,
  esTarjeta,
  textoNumero,
  type CreditoDisponible,
  type Cuenta,
  type Identificador,
} from "@/lib/tipos";
import { TarjetaBanco, esCuentaBcp } from "./tarjeta-banco";

type Props = {
  cuenta: Cuenta;
  numeros: Identificador[];
  oculto: boolean;
  /** Saldo, o crédito disponible en una tarjeta de crédito; null si no se muestra. */
  valor: number | null;
  /** Línea extra bajo el valor (deuda en la otra moneda de una tarjeta). */
  nota?: string | null;
};

/** Una cuenta dibujada como tarjeta: la del BCP con su diseño; las demás, de un color. */
export function VisualCuenta(props: Props) {
  const etiquetaValor = props.cuenta.tipo === "tarjeta_credito" ? "Disponible" : "Saldo";
  return esCuentaBcp(props.cuenta, props.numeros) ? (
    <TarjetaBanco {...props} etiquetaValor={etiquetaValor} />
  ) : (
    <TarjetaSimple {...props} etiquetaValor={etiquetaValor} />
  );
}

/** Tarjeta bimoneda: la deuda en la otra moneda va aparte, sin convertir. */
export function notaDeuda(credito: CreditoDisponible | undefined, oculto: boolean) {
  const otra = Number(credito?.deuda_secundaria ?? 0);
  if (!credito?.moneda_secundaria || otra === 0) return null;
  const { moneda_secundaria: moneda } = credito;
  return `Deuda ${EN_MONEDA[moneda]}: ${saldo(otra, moneda, oculto)}`;
}

/** Colores: por moneda en dinero disponible, marino en crédito. */
const ESTILO = {
  PEN: { fondo: "bg-turquesa text-marino", suave: "text-marino/65", chip: "bg-marino/10" },
  USD: { fondo: "bg-arena text-marino", suave: "text-arena-osc", chip: "bg-arena-osc/10" },
  EUR: { fondo: "bg-coral text-marino", suave: "text-coral-osc", chip: "bg-coral-osc/10" },
  credito: { fondo: "bg-marino text-fondo", suave: "text-fondo/60", chip: "bg-fondo/10" },
  archivada: { fondo: "bg-bloque text-tenue", suave: "text-tenue", chip: "bg-fondo" },
} as const;

function TarjetaSimple({
  cuenta,
  numeros,
  oculto,
  valor,
  nota,
  etiquetaValor,
}: Props & { etiquetaValor: string }) {
  const credito = cuenta.tipo === "tarjeta_credito";
  const estilo = ESTILO[!cuenta.activa ? "archivada" : credito ? "credito" : cuenta.moneda];
  const banco =
    cuenta.banco && cuenta.banco !== "OTRO"
      ? BANCOS.find((b) => b.valor === cuenta.banco)?.etiqueta.split(" · ")[0]
      : null;

  const limite = Number(cuenta.limite_credito ?? 0);
  const usado =
    credito && valor !== null && limite > 0
      ? Math.min(100, Math.max(0, ((limite - valor) / limite) * 100))
      : null;
  const negativo = !oculto && valor !== null && valor < 0;

  return (
    <div
      className={`flex aspect-[1.586] flex-col justify-between overflow-hidden rounded-2xl p-5 ${estilo.fondo}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={`truncate text-xs font-medium ${estilo.suave}`}>
            {ETIQUETA_TIPO_CUENTA[cuenta.tipo]}
            {banco && ` · ${banco}`}
          </p>
          <p
            className={`mt-0.5 truncate text-lg font-bold tracking-tight ${
              cuenta.activa ? "" : "line-through"
            }`}
          >
            {cuenta.nombre}
          </p>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${estilo.chip}`}>
          {cuenta.moneda}
        </span>
      </div>

      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          {valor !== null && (
            <>
              <p className={`text-xs ${estilo.suave}`}>{etiquetaValor}</p>
              <p
                className={`saldo cifra text-2xl font-extrabold tracking-tight ${
                  !negativo
                    ? ""
                    : credito
                      ? "text-gasto-claro"
                      : "inline-block rounded-lg bg-bloque px-2 text-gasto"
                }`}
              >
                {saldo(valor, cuenta.moneda, oculto)}
              </p>
            </>
          )}
          {usado !== null && (
            <div className={`mt-1.5 flex items-center gap-2 text-xs ${estilo.suave}`}>
              <span className="h-1.5 w-28 overflow-hidden rounded-full bg-fondo/15">
                <span
                  className={`block h-full rounded-full transition-[width] duration-500 ease-out ${
                    usado > 90 ? "bg-gasto-claro" : "bg-turquesa"
                  }`}
                  style={{ width: `${oculto ? 0 : usado}%` }}
                />
              </span>
              <span className="saldo cifra">{oculto ? "••" : Math.round(usado)}% usado</span>
            </div>
          )}
          {nota && <p className={`saldo cifra mt-1 text-xs ${estilo.suave}`}>{nota}</p>}
        </div>
        {numeros.length > 0 && (
          <p className={`cifra shrink-0 text-sm tracking-wide ${estilo.suave}`}>
            {textoNumero(numeros.find((n) => esTarjeta(n.tipo)) ?? numeros[0])}
          </p>
        )}
      </div>
    </div>
  );
}

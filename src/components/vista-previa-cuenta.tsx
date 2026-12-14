import { money } from "@/lib/formato";
import { ETIQUETA_TIPO_CUENTA, type Cuenta, type Identificador } from "@/lib/tipos";
import { TarjetaBanco, esCuentaBcp } from "./tarjeta-banco";

/** Colores de la tarjeta genérica, como en la lista de cuentas. */
const ESTILO = {
  PEN: { fondo: "bg-turquesa text-marino", suave: "text-marino/65" },
  USD: { fondo: "bg-arena text-marino", suave: "text-arena-osc" },
  EUR: { fondo: "bg-coral text-marino", suave: "text-coral-osc" },
  credito: { fondo: "bg-marino text-fondo", suave: "text-fondo/60" },
} as const;

/**
 * Cómo se verá la cuenta en la lista: tarjeta BCP si es del BCP, si no la
 * tarjeta de colores Costa. Sirve en el formulario de nueva cuenta.
 */
export function VistaPreviaCuenta({
  cuenta,
  numeros,
  valor,
}: {
  cuenta: Cuenta;
  numeros: Identificador[];
  valor: number;
}) {
  const credito = cuenta.tipo === "tarjeta_credito";
  const etiquetaValor = credito ? "Disponible" : "Saldo";

  if (esCuentaBcp(cuenta, numeros)) {
    return (
      <TarjetaBanco
        cuenta={cuenta}
        numeros={numeros}
        oculto={false}
        valor={valor}
        etiquetaValor={etiquetaValor}
      />
    );
  }

  const estilo = credito ? ESTILO.credito : ESTILO[cuenta.moneda];
  // Solo los números ya escritos (los vacíos llegan como "••••").
  const digitos = numeros
    .filter((n) => /\d/.test(n.ultimos_digitos))
    .map((n) => `•••• ${n.ultimos_digitos}`)
    .join("  ");

  return (
    <div
      className={`flex aspect-[1.586] flex-col justify-between rounded-2xl p-5 shadow-lg shadow-marino/15 ${estilo.fondo}`}
    >
      <div>
        <p className={`text-xs font-bold tracking-wider uppercase ${estilo.suave}`}>
          {ETIQUETA_TIPO_CUENTA[cuenta.tipo]} · {cuenta.moneda}
        </p>
        <p className="mt-1 truncate text-lg font-bold">{cuenta.nombre}</p>
      </div>
      <div>
        <p className={`text-xs font-bold tracking-wider uppercase ${estilo.suave}`}>
          {etiquetaValor}
        </p>
        <p className="cifra text-2xl font-extrabold">{money(valor, cuenta.moneda)}</p>
        {digitos && <p className={`cifra mt-1 text-xs ${estilo.suave}`}>{digitos}</p>}
      </div>
    </div>
  );
}

import Image from "next/image";
import { saldo } from "@/lib/formato";
import {
  esTarjeta as esNumeroDeTarjeta,
  modeloDe,
  type Cuenta,
  type Identificador,
  type RedTarjeta,
} from "@/lib/tipos";

/**
 * Una cuenta se dibuja como tarjeta BCP si su banco es el BCP. Las de antes de la
 * migración 05 (sin banco) lo deducen de sus números o de su nombre.
 */
export function esCuentaBcp(cuenta: Cuenta, numeros: Identificador[]) {
  if (cuenta.banco) return cuenta.banco === "BCP";
  return numeros.some((n) => n.banco === "BCP") || /\bbcp\b/i.test(cuenta.nombre);
}

type Diseno = "debito" | "credito" | "latam_pass" | "qore";

// Soles y dólares usan la misma tarjeta, como en la vida real; la moneda se
// distingue con la pastilla de arriba a la derecha.
const VARIANTE = {
  debito: {
    fondo: ["#2a7be4", "#0d47b8", "#06297f"],
    curva: ["#ff6a13", "#e8470c"],
    marca: "#ff6a13",
    texto: "text-white",
    barra: "#ff6a13",
    pista: "bg-white/20",
  },
  // Crédito sin modelo: oscura.
  credito: {
    fondo: ["#2a3550", "#141a2a", "#07090f"],
    curva: ["#ff6a13", "#e8470c"],
    marca: "#ff6a13",
    texto: "text-white",
    barra: "#ff6a13",
    pista: "bg-white/20",
  },
  // Visa Platinum LATAM Pass: plateada con ondas cruzadas.
  latam_pass: {
    fondo: ["#d6d8db", "#aeb1b6", "#888b91"],
    curva: ["#ffffff", "#ffffff"],
    marca: "#ffffff",
    // Letras blancas como en la tarjeta impresa, con sombra para leerse sobre la plata.
    texto: "text-white [text-shadow:0_1px_2px_rgb(0_0_0/0.35)]",
    barra: "#ffffff",
    pista: "bg-black/15",
  },
  // Visa Platinum Qore: gris con la Q grande.
  qore: {
    fondo: ["#a8a8a8", "#8c8c8c", "#6f6f6f"],
    curva: ["#ff6a13", "#e8470c"],
    marca: "#ff6a13",
    texto: "text-white",
    barra: "#ff6a13",
    pista: "bg-white/20",
  },
} as const;

/**
 * Tarjeta con el aspecto de una tarjeta BCP: degradado, curva lateral, trama de
 * puntos, chip y red de pago. Muestra el saldo (o el disponible) en lugar del vencimiento.
 */
export function TarjetaBanco({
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
  const credito = cuenta.tipo === "tarjeta_credito";
  const id = `tb${cuenta.id}`;

  const tarjeta = numeros.find((n) => esNumeroDeTarjeta(n.tipo));
  const modelo = tarjeta ? modeloDe(tarjeta) : undefined;
  const diseno: Diseno = modelo?.programa ?? (credito ? "credito" : "debito");
  const v = VARIANTE[diseno];
  const numeroCuenta = numeros.find((n) => n.tipo === "cuenta");
  const nombre = cuenta.nombre.replace(/^\s*bcp\s*[-·:]?\s*/i, "") || cuenta.nombre;

  const limite = Number(cuenta.limite_credito ?? 0);
  const usado =
    credito && valor !== null && limite > 0
      ? Math.min(100, Math.max(0, ((limite - valor) / limite) * 100))
      : null;

  return (
    <div
      className={`@container relative aspect-[1.586] overflow-hidden rounded-2xl shadow-lg shadow-marino/15 ${v.texto} ${
        cuenta.activa ? "" : "opacity-60 grayscale"
      }`}
    >
      <svg
        viewBox="0 0 320 202"
        className="absolute inset-0 h-full w-full"
        aria-hidden
      >
        <defs>
          <linearGradient id={`${id}f`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={v.fondo[0]} />
            <stop offset=".55" stopColor={v.fondo[1]} />
            <stop offset="1" stopColor={v.fondo[2]} />
          </linearGradient>
          <linearGradient id={`${id}c`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={v.curva[0]} />
            <stop offset="1" stopColor={v.curva[1]} />
          </linearGradient>
          <radialGradient id={`${id}b`} cx=".2" cy=".1" r=".8">
            <stop offset="0" stopColor="#fff" stopOpacity=".22" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
          <pattern id={`${id}p`} width="9" height="9" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1.2" fill="#fff" />
          </pattern>
          <linearGradient id={`${id}d`} x1="0" y1="1" x2=".9" y2=".2">
            <stop offset="0" stopColor="#fff" stopOpacity=".55" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <mask id={`${id}m`}>
            <rect width="320" height="202" fill={`url(#${id}d)`} />
          </mask>
        </defs>
        <rect width="320" height="202" fill={`url(#${id}f)`} />
        <rect width="320" height="202" fill={`url(#${id}b)`} />
        <rect
          x="0"
          y="95"
          width="220"
          height="107"
          fill={`url(#${id}p)`}
          mask={`url(#${id}m)`}
          opacity={diseno === "latam_pass" ? ".7" : ".55"}
        />
        {(diseno === "debito" || diseno === "credito") && (
          <>
            <path
              d="M232 0 C268 52 262 140 132 202 L320 202 L320 0Z"
              fill="#000"
              opacity=".18"
              transform="translate(-8 0)"
            />
            <path d="M232 0 C268 52 262 140 132 202 L320 202 L320 0Z" fill={`url(#${id}c)`} />
          </>
        )}
        {diseno === "latam_pass" && (
          <g fill="none" stroke="#fff" strokeLinecap="round">
            <path d="M-10 70 C70 40 120 150 200 110 S300 40 340 80" strokeWidth="10" opacity=".45" />
            <path d="M-10 95 C80 150 140 40 220 80 S300 150 340 110" strokeWidth="6" opacity=".55" />
            <path d="M-10 82 C75 95 130 95 210 95 S300 95 340 95" strokeWidth="2" opacity=".5" />
          </g>
        )}
        {diseno === "qore" && (
          <g fill="#fff">
            <circle cx="262" cy="58" r="92" fill="none" stroke="#fff" strokeWidth="26" opacity=".13" />
            <path d="M300 120 l34 52 -24 10 -30 -50z" opacity=".13" />
            <path
              d="M214 104 C218 132 224 140 252 144 C224 148 218 156 214 184 C210 156 204 148 176 144 C204 140 210 132 214 104Z"
              opacity=".2"
            />
          </g>
        )}
      </svg>

      <div className="absolute inset-0 flex flex-col px-[7cqw] py-[6cqw]">
        {/* Marca, nombre y moneda */}
        <div className="flex items-start gap-[4cqw]">
          <span
            className={`text-[7cqw] leading-none font-extrabold tracking-tight italic ${
              diseno === "latam_pass" ? "text-white [text-shadow:0_1px_2px_rgb(0_0_0/0.35)]" : ""
            }`}
          >
            <span style={{ color: v.marca }}>›</span>BCP
            <span style={{ color: v.marca }}>›</span>
          </span>
          <span
            className={`mt-[1cqw] min-w-0 flex-1 truncate text-[3.6cqw] font-bold ${
              cuenta.activa ? "" : "line-through"
            }`}
          >
            {nombre}
          </span>
          <span
            className={`shrink-0 rounded-full px-[2.4cqw] py-[0.8cqw] text-[3cqw] font-bold ${
              diseno === "latam_pass" && cuenta.moneda === "PEN"
                ? "bg-black/15 text-white"
                : MONEDA[cuenta.moneda].clase
            }`}
          >
            {MONEDA[cuenta.moneda].texto}
          </span>
        </div>

        {/* Chip: solo si hay una tarjeta física asociada */}
        <div className="mt-[5cqw] flex h-[8.1cqw] items-center justify-between">
          {tarjeta && (
            <span className="block h-full w-[10.6cqw] rounded-[1.6cqw] bg-gradient-to-br from-[#e8e8ea] to-[#a9adb5] ring-1 ring-black/10" />
          )}
          {diseno === "latam_pass" && (
            <span className="text-right leading-none text-white [text-shadow:0_1px_2px_rgb(0_0_0/0.35)]">
              <span className="block text-[4.4cqw] font-extrabold tracking-[0.12em]">LATAM</span>
              <span className="block text-[3cqw] font-medium tracking-[0.35em]">PASS</span>
            </span>
          )}
          {diseno === "qore" && (
            <span className="text-[7.5cqw] leading-none font-light tracking-tight text-white">
              Qore
            </span>
          )}
        </div>

        <p className="cifra mt-[3cqw] text-[4.7cqw] font-bold tracking-[0.1em]">
          {tarjeta
            ? `•••• •••• •••• ${tarjeta.ultimos_digitos}`
            : numeroCuenta
              ? `Cuenta •••• ${numeroCuenta.ultimos_digitos}`
              : ""}
        </p>

        <div className="mt-auto flex items-end justify-between gap-[3cqw]">
          <div className="min-w-0">
            {valor !== null && (
              <>
                <p className="text-[2.6cqw] font-bold tracking-wider uppercase opacity-75">
                  {etiquetaValor}
                </p>
                <p
                  className={`saldo cifra text-[6cqw] leading-tight font-extrabold ${
                    !oculto && valor < 0 ? "text-gasto-claro" : ""
                  }`}
                >
                  {saldo(valor, cuenta.moneda, oculto)}
                </p>
              </>
            )}
            {usado !== null && (
              <div className="mt-[1.5cqw] flex items-center gap-[2cqw]">
                <span className={`h-[1.3cqw] w-[34cqw] overflow-hidden rounded-full ${v.pista}`}>
                  <span
                    className="block h-full rounded-full transition-[width] duration-500 ease-out"
                    style={{
                      width: `${oculto ? 0 : usado}%`,
                      backgroundColor: v.barra,
                    }}
                  />
                </span>
                <span className="saldo cifra text-[2.6cqw] opacity-80">
                  {oculto ? "••" : Math.round(usado)}% usado
                </span>
              </div>
            )}
            {nota && <p className="saldo cifra mt-[1cqw] text-[2.8cqw] font-semibold">{nota}</p>}
          </div>

          <div className="flex shrink-0 flex-col items-end gap-[1.5cqw]">
            {tarjeta?.red && <LogoRed red={tarjeta.red} />}
            <span
              className={`text-[3cqw] font-medium ${
                diseno === "latam_pass" ? "text-white [text-shadow:0_1px_2px_rgb(0_0_0/0.35)]" : ""
              }`}
            >
              {modelo
                ? CATEGORIA[modelo.categoria]
                : credito
                  ? "Crédito"
                  : cuenta.tipo === "ahorro"
                    ? "Ahorro"
                    : "Débito"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

const CATEGORIA = {
  clasica: "Clásica",
  oro: "Oro",
  platinum: "Platinum",
  signature: "Signature",
  infinite: "Infinite",
} as const;

/** Pastilla de moneda: dólares en arena, igual que en el Resumen. */
const MONEDA = {
  PEN: { texto: "S/ Soles", clase: "bg-white/20 text-white backdrop-blur-sm" },
  USD: { texto: "$ Dólares", clase: "bg-arena text-arena-osc" },
  EUR: { texto: "€ Euros", clase: "bg-coral text-coral-osc" },
} as const;

/** Logo de la red de pago, a escala de la tarjeta. */
function LogoRed({ red }: { red: RedTarjeta }) {
  if (red === "visa") {
    // Letras blancas sobre la tarjeta, como en la tarjeta impresa.
    return (
      <Image
        src="/redes/visa.png"
        alt="Visa"
        width={400}
        height={129}
        className="w-[17cqw] drop-shadow-sm"
      />
    );
  }
  if (red === "amex") {
    return (
      <Image
        src="/redes/amex.png"
        alt="American Express"
        width={240}
        height={240}
        className="w-[11cqw] rounded-[0.6cqw]"
      />
    );
  }
  if (red === "mastercard") {
    return (
      <svg viewBox="0 0 48 30" className="w-[13cqw]" role="img" aria-label="Mastercard">
        <circle cx="15" cy="15" r="14" fill="#eb001b" />
        <circle cx="33" cy="15" r="14" fill="#f79e1b" />
        <path d="M24 4.3a14 14 0 0 1 0 21.4a14 14 0 0 1 0-21.4z" fill="#ff5f00" />
      </svg>
    );
  }
  return (
    <span className="rounded-[0.6cqw] bg-white px-[1.6cqw] py-[1cqw] text-[2.8cqw] leading-none font-bold text-[#004a97]">
      Diners Club
    </span>
  );
}

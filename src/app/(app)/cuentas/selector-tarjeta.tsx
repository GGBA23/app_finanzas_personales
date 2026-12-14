"use client";

import {
  REDES,
  modelosPara,
  type Banco,
  type TipoIdentificador,
} from "@/lib/tipos";

/**
 * Select "Tarjeta": primero los modelos con diseño propio del banco (Visa
 * Platinum LATAM Pass…), luego solo la red. Manda "modelo:<id>" o "red:<red>".
 * `form` permite asociarlo a un formulario que está en otra parte de la página.
 */
export function SelectorTarjeta({
  name,
  banco,
  tipo,
  valor,
  alCambiar,
  form,
  className = "campo",
}: {
  name: string;
  banco: Banco | null | undefined;
  tipo: TipoIdentificador;
  valor?: string;
  alCambiar?: (valor: string) => void;
  form?: string;
  className?: string;
}) {
  const modelos = modelosPara(banco, tipo);

  return (
    <select
      name={name}
      form={form}
      {...(alCambiar ? { value: valor ?? "" } : { defaultValue: valor ?? "" })}
      onChange={(e) => alCambiar?.(e.target.value)}
      className={className}
      aria-label="Modelo o red de la tarjeta"
    >
      <option value="">Tarjeta: sin indicar</option>
      {modelos.length > 0 && (
        <optgroup label={`Modelos ${banco}`}>
          {modelos.map((m) => (
            <option key={m.id} value={`modelo:${m.id}`}>
              {m.etiqueta}
            </option>
          ))}
        </optgroup>
      )}
      <optgroup label="Solo la red">
        {REDES.map((r) => (
          <option key={r.valor} value={`red:${r.valor}`}>
            {r.etiqueta}
          </option>
        ))}
      </optgroup>
    </select>
  );
}

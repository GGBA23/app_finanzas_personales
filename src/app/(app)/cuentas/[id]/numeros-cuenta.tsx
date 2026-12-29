import { Plegable } from "@/components/plegable";
import {
  ETIQUETA_IDENTIFICADOR,
  esTarjeta,
  identificadoresPermitidos,
  textoNumero,
  valorTarjeta,
  type Banco,
  type Cuenta,
  type Identificador,
} from "@/lib/tipos";
import { eliminarIdentificador } from "../acciones";
import { SelectorTarjeta } from "../selector-tarjeta";
import { AgregarNumero } from "./agregar-numero";
import { GuardarTarjetas } from "./guardar-tarjetas";

/** Números de la cuenta: con ellos se reconocen sus correos. Se configuran una vez, van plegados. */
export function NumerosCuenta({
  cuenta,
  banco,
  numeros,
}: {
  cuenta: Cuenta;
  banco: Banco | null;
  numeros: Identificador[];
}) {
  const permitidos = identificadoresPermitidos(cuenta.tipo);
  if (permitidos.length === 0) return null; // efectivo

  return (
    <Plegable
      titulo={<h2 className="text-sm font-semibold text-suave">Números asociados</h2>}
      extra={numeros.length > 0 ? numeros.map(textoNumero).join(" · ") : "Ninguno"}
    >
      <p className="px-5 pb-4 text-sm text-suave">
        Los correos del banco que mencionen estos números se registran solos en esta cuenta.
      </p>

      {numeros.length > 0 && (
        <ul className="divide-y divide-fondo border-t border-fondo">
          {numeros.map((n) => (
            <li key={n.id} className="space-y-2 px-5 py-3">
              <div className="flex items-center justify-between gap-3">
                <p className="cifra min-w-0 truncate text-sm font-medium text-marino">
                  {textoNumero(n)}
                  <span className="font-normal text-suave">
                    {" "}
                    · {ETIQUETA_IDENTIFICADOR[n.tipo]}
                  </span>
                </p>
                <form action={eliminarIdentificador}>
                  <input type="hidden" name="id" value={n.id} />
                  <input type="hidden" name="cuenta_id" value={cuenta.id} />
                  <button type="submit" className="btn-fantasma -mr-3 text-xs">
                    Quitar
                  </button>
                </form>
              </div>
              {esTarjeta(n.tipo) && (
                <>
                  <input type="hidden" form="redes" name={`tipo_${n.id}`} value={n.tipo} />
                  <SelectorTarjeta
                    name={`red_${n.id}`}
                    banco={banco}
                    tipo={n.tipo}
                    valor={valorTarjeta(n)}
                    form="redes"
                    className="campo py-2 text-sm"
                  />
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {numeros.some((n) => esTarjeta(n.tipo)) && (
        <GuardarTarjetas id="redes" cuentaId={cuenta.id} />
      )}

      <div className="border-t border-fondo p-5">
        <h3 className="mb-3 text-sm font-semibold text-suave">
          {numeros.length > 0 ? "Agregar otro" : "Agregar número"}
        </h3>
        <AgregarNumero cuentaId={cuenta.id} banco={banco} permitidos={permitidos} />
      </div>
    </Plegable>
  );
}

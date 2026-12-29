"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { crearCuenta, type EstadoCuenta } from "./acciones";
import {
  BANCOS,
  MONEDAS,
  TIPOS_CUENTA,
  digitosDe,
  leerTarjeta,
  type Banco,
  type Cuenta,
  type Identificador,
  type Moneda,
  type TipoCuenta,
} from "@/lib/tipos";
import { VistaPreviaCuenta } from "@/components/vista-previa-cuenta";
import {
  NumerosAsociados,
  filasIniciales,
  type Fila,
} from "./numeros-asociados";

const inicial: EstadoCuenta = { error: null };

export function FormularioCuenta() {
  const [estado, accion, enviando] = useActionState(crearCuenta, inicial);
  const [tipo, setTipoEstado] = useState<TipoCuenta>("debito");
  const [banco, setBancoEstado] = useState<Banco>("BCP");
  const [nombre, setNombre] = useState("");
  const [moneda, setMoneda] = useState<Moneda>("PEN");
  const [saldoInicial, setSaldoInicial] = useState("0");
  const [limite, setLimite] = useState("");
  const [filas, setFilas] = useState<Fila[]>(() => filasIniciales("debito"));
  const esTarjeta = tipo === "tarjeta_credito";
  const conBanco = tipo !== "efectivo";

  // Al cambiar el tipo o el banco, los números asociados vuelven a empezar.
  const setTipo = (t: TipoCuenta) => {
    setTipoEstado(t);
    setFilas(filasIniciales(t));
  };
  const setBanco = (b: Banco) => {
    setBancoEstado(b);
    setFilas(filasIniciales(tipo));
  };

  const bancoCuenta = conBanco ? banco : null;
  const previa = {
    id: 0,
    nombre: nombre.trim() || "Nombre de la cuenta",
    tipo,
    moneda,
    banco: bancoCuenta,
    activa: true,
    saldo_inicial: Number(saldoInicial) || 0,
    limite_credito: esTarjeta ? Number(limite) || 0 : null,
    fecha_corte: null,
    fecha_pago: null,
  } as Cuenta;
  const numerosPrevia: Identificador[] = filas.map((f) => ({
    id: f.clave,
    cuenta_id: 0,
    tipo: f.tipo,
    ultimos_digitos: f.digitos.padEnd(digitosDe(f.tipo), "•"),
    banco: bancoCuenta ?? "",
    ...leerTarjeta(f.red, f.tipo, bancoCuenta),
  }));

  return (
    <form
      action={accion}
      className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]"
    >
      <aside className="lg:sticky lg:top-6 lg:col-start-2 lg:row-start-1">
        <p className="etiqueta">Vista previa</p>
        <div className="mx-auto max-w-sm">
          <VistaPreviaCuenta
            cuenta={previa}
            numeros={numerosPrevia}
            valor={esTarjeta ? Number(limite) || 0 : Number(saldoInicial) || 0}
          />
        </div>
      </aside>

      <div className="space-y-5 lg:col-start-1 lg:row-start-1">
        <div className="panel space-y-5 p-5">
          <div>
            <label className="etiqueta" htmlFor="nombre">
              Nombre
            </label>
            <input
              id="nombre"
              name="nombre"
              required
              maxLength={80}
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              className="campo"
              placeholder="BCP Soles"
            />
          </div>

          <div>
            <span className="etiqueta">Tipo</span>
            <div className="grid grid-cols-2 gap-2">
              {TIPOS_CUENTA.map((t) => (
                <label
                  key={t.valor}
                  className={`cursor-pointer rounded-xl border px-3.5 py-3 text-sm font-medium transition ${
                    tipo === t.valor ? "opcion-activa" : "opcion"
                  }`}
                >
                  <input
                    type="radio"
                    name="tipo"
                    value={t.valor}
                    checked={tipo === t.valor}
                    onChange={() => setTipo(t.valor)}
                    className="sr-only"
                  />
                  {t.etiqueta}
                </label>
              ))}
            </div>
          </div>

          {conBanco && (
            <div>
              <label className="etiqueta" htmlFor="banco">
                Banco
              </label>
              <select
                id="banco"
                name="banco"
                value={banco}
                onChange={(e) => setBanco(e.target.value as Banco)}
                className="campo"
              >
                {BANCOS.map((b) => (
                  <option key={b.valor} value={b.valor}>
                    {b.etiqueta}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="etiqueta" htmlFor="moneda">
                Moneda
              </label>
              <select
                id="moneda"
                name="moneda"
                className="campo"
                value={moneda}
                onChange={(e) => setMoneda(e.target.value as Moneda)}
              >
                {MONEDAS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            {!esTarjeta && (
              <div>
                <label className="etiqueta" htmlFor="saldo_inicial">
                  Saldo inicial
                </label>
                <input
                  id="saldo_inicial"
                  name="saldo_inicial"
                  type="number"
                  step="0.01"
                  inputMode="decimal"
                  value={saldoInicial}
                  onChange={(e) => setSaldoInicial(e.target.value)}
                  className="campo cifra"
                />
              </div>
            )}
          </div>

          {!esTarjeta ? (
            <p className="text-xs text-tenue">
              El saldo inicial es el único número que escribes a mano. Desde
              ahí, el saldo se calcula solo con tus movimientos.
            </p>
          ) : (
            <p className="text-xs text-tenue">
              Una tarjeta no lleva saldo inicial: su crédito disponible sale del
              límite menos los gastos, más los pagos que le hagas.
            </p>
          )}
        </div>

        {esTarjeta && (
          <div className="panel space-y-5 p-5">
            <h2 className="text-lg">Datos de la tarjeta</h2>

            <div>
              <label className="etiqueta" htmlFor="limite_credito">
                Límite de crédito
              </label>
              <input
                id="limite_credito"
                name="limite_credito"
                type="number"
                step="0.01"
                min="0.01"
                inputMode="decimal"
                required
                value={limite}
                onChange={(e) => setLimite(e.target.value)}
                className="campo cifra"
                placeholder="10000.00"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="etiqueta" htmlFor="fecha_corte">
                  Día de corte
                </label>
                <input
                  id="fecha_corte"
                  name="fecha_corte"
                  type="number"
                  min="1"
                  max="31"
                  inputMode="numeric"
                  className="campo cifra"
                  placeholder="15"
                />
              </div>
              <div>
                <label className="etiqueta" htmlFor="fecha_pago">
                  Día de pago
                </label>
                <input
                  id="fecha_pago"
                  name="fecha_pago"
                  type="number"
                  min="1"
                  max="31"
                  inputMode="numeric"
                  className="campo cifra"
                  placeholder="5"
                />
              </div>
            </div>

            <p className="text-xs text-tenue">
              Con estas fechas el Resumen calcula cuánto te toca pagar. Si la
              tarjeta ya tenía deuda, agrégala después en «Editar».
            </p>
          </div>
        )}

        <NumerosAsociados
          key={`${tipo}-${banco}`}
          tipoCuenta={tipo}
          banco={bancoCuenta}
          alCambiar={setFilas}
        />

        {estado.error && <p className="aviso-error">{estado.error}</p>}

        <div className="flex gap-3">
          <Link href="/cuentas" className="btn-secundario flex-1">
            Cancelar
          </Link>
          <button
            type="submit"
            className="btn-primario flex-1"
            disabled={enviando}
          >
            {enviando ? "Guardando…" : "Crear cuenta"}
          </button>
        </div>
      </div>
    </form>
  );
}

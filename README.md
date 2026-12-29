# Finanzas personales

Interfaz web para registrar cuentas y movimientos sobre el esquema de
`esquema_finanzas_personales.sql`. Next.js 16 (App Router) + Tailwind v4 +
Supabase. Pensada mobile-first y desplegable en el plan gratuito de Vercel.

Proyecto independiente: no comparte credenciales, esquema ni convenciones con
ninguna otra base o infraestructura.

## Puesta en marcha

### 1. Variables de entorno

Copia tus llaves desde Supabase (**Settings → API**) a `.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=https://xxxxxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOi...
```

### 2. Seguridad de la base (obligatorio antes de usarla de verdad)

El esquema base crea las tablas **sin Row Level Security**. Como la anon key
viaja en el navegador, sin RLS cualquiera con la URL del proyecto puede leer y
escribir tus datos. Ejecuta una vez, en el SQL Editor de Supabase:

`sql/01-rls-y-vistas.sql`

Además de activar RLS, ese script pone las vistas en `security_invoker` para
que respeten las políticas de las tablas.

### 3. Usuario

La app no tiene registro: es de un solo dueño. Crea tu usuario en Supabase →
**Authentication → Users → Add user**, con correo y contraseña, y marca el
correo como confirmado.

### 4. Correr

```bash
npm run dev
```

## Estructura

```
src/
  proxy.ts                  Guarda de sesión (en Next 16 reemplaza a middleware.ts)
  lib/
    supabase/client.ts      Cliente de navegador
    supabase/server.ts      Cliente de servidor (cookies, @supabase/ssr)
    tipos.ts                Tipos del dominio, espejo del esquema SQL
    datos.ts                Lecturas: cuentas, categorías, vistas, movimientos
    validaciones.ts         Reglas de la sección 6 del documento de negocio
    formato.ts              Montos, monedas y fechas
  app/
    login/                  Auth con correo y contraseña
    (app)/                  Rutas protegidas: resumen, cuentas, movimientos
sql/01-rls-y-vistas.sql     RLS + vistas security_invoker
```

## Decisiones que conviene tener presentes

- **El saldo nunca se guarda.** Todo sale de `vw_saldos_cuentas` y
  `vw_credito_disponible`. Si corriges o borras un movimiento, el saldo se
  recalcula solo.
- **No se consolidan monedas.** El resumen muestra un total por moneda, nunca
  una suma cruzada (regla 5).
- **La moneda del movimiento la fija la cuenta de origen**, no el usuario. Excepción:
  la tarjeta de crédito bimoneda (`sql/07-tarjeta-bimoneda.sql`). Como en el BCP, hay
  una sola línea pero la deuda va por moneda: un consumo en dólares es deuda en dólares
  y el pago elige qué deuda paga (desde soles, se indica cuánto bajó la deuda y de ahí
  sale el tipo de cambio). El disponible descuenta solo la deuda en la moneda de la
  tarjeta; la otra se muestra aparte, sin convertir.
- **Una compra en cuotas suma toda su deuda, pero es gasto cuota por cuota**
  (`sql/08-cuotas-y-saldo-anterior.sql`; `09` las numera como el banco): cada una en el cierre en que se factura. Las
  cuotas no son movimientos; se calculan desde `compras_cuotas`. Si la compra ya estaba
  registrada, se pasa a cuotas desde su detalle y deja de contar completa.
- **El saldo anterior de una tarjeta es deuda, no gasto**: se edita en la cuenta.
- **El exceso de crédito advierte, no bloquea** (regla 6.5): el gasto se
  registra y la app muestra el aviso al volver al historial.
- **Las validaciones viven en `lib/validaciones.ts`** y corren dos veces: en el
  formulario y en el server action, que relee las cuentas de la base en vez de
  confiar en lo que llegó del cliente. Los `check constraints` son la tercera
  barrera.

### Dos límites heredados de las vistas

Las vistas del esquema solo contemplan la tarjeta de crédito como destino de
un pago y como origen de gastos. Por eso el formulario bloquea dos casos que la
base sí aceptaría, pero que dejarían el crédito disponible mal calculado:

- **Transferir desde** una tarjeta (adelanto de efectivo).
- Registrar un **ingreso** en una tarjeta (por ejemplo, un reembolso).

Si alguno de los dos te hace falta, hay que ampliar primero las vistas.

## Automatización por correo (BCP)

Los correos de notificación del BCP se convierten en movimientos solos:

```
Gmail ──(Apps Script, cada 10 min)──► POST /api/ingesta/correo ──► eventos_entrada ──► transacciones
                                                                        │
                                                                        └─ si falta algo ─► /revisar
```

- **Formatos que lee hoy:** consumo con tarjeta de débito o de crédito, transferencia a
  terceros, transferencia entre mis cuentas, pago de servicios y yapeos ([src/lib/correos/parser.ts](src/lib/correos/parser.ts),
  con tests en `npm test`). Un formato desconocido no se registra: queda en "Por revisar".
- **Qué cuenta es:** por los últimos 4 dígitos que registras en cada cuenta
  ("Números asociados"). La base impide asociar el mismo número a dos cuentas.
- **Qué categoría:** por reglas de texto sobre el comercio o destinatario
  ("OXXO" → Comida). Se crean al confirmar un correo en "Por revisar".
- **Transferencia a terceros:** si el destino es una cuenta tuya registrada, se guarda
  como transferencia; si no, como gasto.
- **Casas de cambio** (Kambista, Rextie, Tkambio, Instakash): el BCP las avisa como
  transferencia a terceros, pero se guardan como traspaso a tu cuenta en la otra moneda.
  El correo del BCP no trae cuánto llegó. En Kambista lo trae la boleta en PDF adjunta al
  correo "¡Operación finalizada con éxito!": el script la envía, la app la cruza con el
  envío (misma moneda y monto, hasta 3 días de diferencia) y completa el monto recibido.
  Si tienes una sola cuenta en la otra moneda, el cambio se registra solo; si tienes
  varias, eliges la cuenta en "Por revisar" con el monto ya puesto. En las demás casas
  escribes el monto recibido y la app calcula el tipo de cambio.
- **Yape:** el correo "¡Acabas de yapear exitosamente!" se registra como gasto
  ("Yape a …"). No dice de qué cuenta salió el dinero, solo los últimos 3 dígitos de tu
  celular: asócialos como "Celular de Yape" a la cuenta BCP afiliada (requiere
  `sql/06-yape.sql`). Hoy el BCP no avisa los yapeos; si empieza a hacerlo, revisar
  que ese correo no registre el mismo gasto otra vez.
- **Saldo inicial:** es el saldo al crear la cuenta. Un correo con fecha anterior ya está
  incluido en él, así que se descarta en vez de registrarse.
- **Nunca adivina.** Cuenta sin asociar, categoría sin regla o moneda distinta →
  el correo queda pendiente con el motivo. Duplicados: el número de operación y el id
  de Gmail son únicos.

### Puesta en marcha

1. Ejecuta `sql/02-automatizacion-correos.sql` y `sql/03-precision-tipo-cambio.sql`
   en el SQL Editor.
2. En `.env.local` (y en Vercel) completa `SUPABASE_SECRET_KEY` con la **secret key**
   de Supabase. Solo la usa el endpoint de ingesta, que no tiene sesión de usuario.
   `INGESTA_TOKEN` ya viene generado en `.env.local`; usa el mismo valor en Vercel.
3. En cada cuenta, registra sus números asociados (Cuentas → nombre de la cuenta).
4. Despliega en Vercel e instala `scripts/gmail-bcp.gs` en
   [script.google.com](https://script.google.com) siguiendo las instrucciones
   del propio archivo. Apps Script necesita la URL pública: no puede llamar a localhost.

## Fuera de alcance por ahora

Bot de Telegram, ciclo de facturación de tarjeta,
conversión automática de tipo de cambio, presupuestos por categoría. La tabla
`recurrencias` existe en la base pero todavía no se usa desde la app.

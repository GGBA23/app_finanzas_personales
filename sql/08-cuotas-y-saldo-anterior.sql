-- =========================================================
-- 08 · Compras en cuotas y saldo anterior de una tarjeta
-- La deuda de una tarjeta salía solo de los movimientos registrados: faltaba
-- lo que ya se debía antes de usar la app y las compras en cuotas.
--   · deuda_anterior: lo que se debía sin cuotas antes del primer movimiento.
--     Suma a la deuda; no es un gasto de ningún mes.
--   · compras_cuotas: cuotas que faltan cobrar. Todas suman a la deuda desde ya;
--     cada una cuenta como gasto en el cierre del mes en que se factura.
--   · transaccion_id: compra que ya estaba registrada como gasto completo. Las
--     cuotas la reemplazan en la deuda; si se quitan las cuotas, vuelve a contar.
-- =========================================================
begin;

alter table cuentas
    add column if not exists deuda_anterior numeric(14,2) not null default 0
        check (deuda_anterior >= 0),
    add column if not exists deuda_anterior_secundaria numeric(14,2) not null default 0
        check (deuda_anterior_secundaria >= 0);

comment on column cuentas.deuda_anterior is
    'Tarjeta: deuda sin cuotas previa a la app, en la moneda de la tarjeta';
comment on column cuentas.deuda_anterior_secundaria is
    'Tarjeta: deuda sin cuotas previa a la app, en la otra moneda (PEN/USD)';

create table if not exists compras_cuotas (
    id              bigint generated always as identity primary key,
    cuenta_id       bigint not null references cuentas(id) on delete cascade,
    transaccion_id  bigint unique references transacciones(id) on delete cascade,
    categoria_id    bigint references categorias(id) on delete set null,
    descripcion     text not null check (length(trim(descripcion)) > 0),
    moneda          text not null check (moneda in ('PEN', 'USD', 'EUR')),
    monto_cuota     numeric(14,2) not null check (monto_cuota > 0),
    -- Cuotas que faltaban al registrarla (en una compra nueva, todas).
    cuotas          integer not null check (cuotas between 1 and 60),
    -- Mes de facturación de la primera de esas cuotas (día 1).
    primera_cuota   date not null check (extract(day from primera_cuota) = 1),
    creado_en       timestamptz not null default now()
);

create index if not exists idx_compras_cuotas_cuenta on compras_cuotas (cuenta_id);

comment on table compras_cuotas is
    'Compras en cuotas con tarjeta de crédito: cuotas pendientes y desde qué mes se facturan';

alter table compras_cuotas enable row level security;

drop policy if exists "acceso_autenticado" on compras_cuotas;
create policy "acceso_autenticado" on compras_cuotas
    for all to authenticated using (true) with check (true);

revoke all on compras_cuotas from anon;
grant select, insert, update, delete on compras_cuotas to authenticated;

-- Mismas columnas que en 07: solo cambia qué suma a la deuda.
create or replace view vw_credito_disponible with (security_invoker = on) as
with base as (
    select
        c.id,
        c.nombre,
        c.moneda,
        case when c.moneda = 'USD' then 'PEN' else 'USD' end as moneda_secundaria,
        c.limite_credito,
        c.deuda_anterior,
        c.deuda_anterior_secundaria
    from cuentas c
    where c.tipo = 'tarjeta_credito'
),
movimientos as (
    -- Consumos suman deuda en su moneda, salvo los que se pasaron a cuotas.
    select t.cuenta_id as id, t.moneda, t.monto as importe
    from transacciones t
    where t.tipo = 'gasto'
      and not exists (select 1 from compras_cuotas q where q.transaccion_id = t.id)
    union all
    -- Pagos la restan en la moneda pagada.
    select t.cuenta_destino_id, coalesce(t.moneda_destino, c.moneda),
           -round(t.monto * coalesce(t.tipo_cambio, 1), 2)
    from transacciones t
    join cuentas c on c.id = t.cuenta_destino_id
    where t.tipo = 'transferencia'
    union all
    select q.cuenta_id, q.moneda, q.monto_cuota * q.cuotas
    from compras_cuotas q
    union all
    select b.id, b.moneda, b.deuda_anterior from base b
    union all
    select b.id, b.moneda_secundaria, b.deuda_anterior_secundaria from base b
)
select
    b.id as cuenta_id,
    b.nombre,
    b.moneda,
    b.limite_credito,
    b.limite_credito
    - coalesce(sum(m.importe) filter (where m.moneda = b.moneda), 0) as credito_disponible,
    coalesce(sum(m.importe) filter (where m.moneda = b.moneda), 0) as deuda,
    b.moneda_secundaria,
    coalesce(sum(m.importe) filter (where m.moneda = b.moneda_secundaria), 0) as deuda_secundaria
from base b
left join movimientos m on m.id = b.id
group by b.id, b.nombre, b.moneda, b.moneda_secundaria, b.limite_credito;

revoke all on vw_credito_disponible from anon;
grant select on vw_credito_disponible to authenticated;

commit;

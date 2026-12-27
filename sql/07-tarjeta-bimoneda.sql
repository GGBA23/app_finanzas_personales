-- =========================================================
-- 07 · Tarjeta de crédito bimoneda
-- El BCP da una sola línea de crédito, en soles, pero lleva la deuda en soles
-- y en dólares por separado: un consumo en dólares queda como deuda en dólares
-- y se paga en dólares (o en soles, al tipo de cambio del banco).
--   · Un gasto en una tarjeta puede estar en su moneda o en la otra (PEN/USD);
--     la transacción guarda la moneda real del consumo.
--   · moneda_destino: en un pago de tarjeta, qué deuda se paga. Vacío = la de la
--     moneda de la tarjeta. Si difiere de la moneda de origen, tipo_cambio
--     convierte lo que salió en lo que bajó la deuda.
--   · vw_credito_disponible separa la deuda por moneda. El disponible descuenta
--     solo la deuda en la moneda de la tarjeta: convertir la otra pediría un
--     tipo de cambio que solo conoce el banco.
-- =========================================================
begin;

alter table transacciones
    add column if not exists moneda_destino text check (moneda_destino in ('PEN', 'USD', 'EUR'));

comment on column transacciones.moneda_destino is
    'Pago de tarjeta: moneda de la deuda que se paga (vacío = la de la tarjeta)';

drop view if exists vw_credito_disponible;

create view vw_credito_disponible with (security_invoker = on) as
with base as (
    select
        c.id,
        c.nombre,
        c.moneda,
        case when c.moneda = 'USD' then 'PEN' else 'USD' end as moneda_secundaria,
        c.limite_credito
    from cuentas c
    where c.tipo = 'tarjeta_credito'
),
movimientos as (
    -- Consumos suman deuda en su moneda; pagos la restan en la moneda pagada.
    select t.cuenta_id as id, t.moneda, t.monto as importe
    from transacciones t
    where t.tipo = 'gasto'
    union all
    select t.cuenta_destino_id, coalesce(t.moneda_destino, c.moneda),
           -round(t.monto * coalesce(t.tipo_cambio, 1), 2)
    from transacciones t
    join cuentas c on c.id = t.cuenta_destino_id
    where t.tipo = 'transferencia'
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

comment on view vw_credito_disponible is
    'Tarjetas de crédito: deuda por moneda y disponible de la línea (moneda de la tarjeta)';

revoke all on vw_credito_disponible from anon;
grant select on vw_credito_disponible to authenticated;

commit;

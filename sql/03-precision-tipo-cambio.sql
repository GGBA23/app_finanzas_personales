-- =========================================================
-- 03 · Más decimales para el tipo de cambio
-- Con 4 decimales, S/ 1,441.78 → $413.00 se guarda como 0.2865 y llegan $413.07.
-- Con 10 decimales el monto recibido cuadra con el banco.
-- Las vistas dependen de la columna: se recrean igual que antes.
-- =========================================================
begin;

drop view vw_saldos_cuentas;
drop view vw_credito_disponible;

alter table transacciones alter column tipo_cambio type numeric(18,10);

create view vw_saldos_cuentas with (security_invoker = on) as
select
    c.id as cuenta_id,
    c.nombre,
    c.tipo,
    c.moneda,
    c.saldo_inicial
    + coalesce(sum(case when t.tipo = 'ingreso' and t.cuenta_id = c.id then t.monto else 0 end), 0)
    - coalesce(sum(case when t.tipo = 'gasto' and t.cuenta_id = c.id then t.monto else 0 end), 0)
    - coalesce(sum(case when t.tipo = 'transferencia' and t.cuenta_id = c.id then t.monto else 0 end), 0)
    + coalesce(sum(case when t.tipo = 'transferencia' and t.cuenta_destino_id = c.id
                         then round(t.monto * coalesce(t.tipo_cambio, 1), 2) else 0 end), 0)
    as saldo_actual
from cuentas c
left join transacciones t
    on t.cuenta_id = c.id or t.cuenta_destino_id = c.id
where c.tipo <> 'tarjeta_credito'
group by c.id, c.nombre, c.tipo, c.moneda, c.saldo_inicial;

comment on view vw_saldos_cuentas is 'Saldo calculado dinámicamente para cuentas de dinero disponible';

create view vw_credito_disponible with (security_invoker = on) as
select
    c.id as cuenta_id,
    c.nombre,
    c.moneda,
    c.limite_credito,
    c.limite_credito
    - coalesce(sum(case when t.tipo = 'gasto' and t.cuenta_id = c.id then t.monto else 0 end), 0)
    + coalesce(sum(case when t.tipo = 'transferencia' and t.cuenta_destino_id = c.id
                         then round(t.monto * coalesce(t.tipo_cambio, 1), 2) else 0 end), 0)
    as credito_disponible
from cuentas c
left join transacciones t
    on t.cuenta_id = c.id or t.cuenta_destino_id = c.id
where c.tipo = 'tarjeta_credito'
group by c.id, c.nombre, c.moneda, c.limite_credito;

comment on view vw_credito_disponible is 'Crédito disponible calculado dinámicamente para tarjetas de crédito';

revoke all on vw_saldos_cuentas, vw_credito_disponible from anon;
grant select on vw_saldos_cuentas, vw_credito_disponible to authenticated;

commit;

-- =========================================================
-- 05 · Banco de cada cuenta y modelo de cada tarjeta
-- - cuentas.banco: a qué banco pertenece la cuenta (null en efectivo).
-- - cuenta_identificadores.categoria / programa: categoría (Platinum, Oro…)
--   y programa (LATAM Pass, Qore…) de una tarjeta, para dibujarla como la real.
-- =========================================================
begin;

alter table cuentas
    add column banco text
        check (banco in ('BCP', 'INTERBANK', 'BBVA', 'SCOTIABANK', 'OTRO'));

comment on column cuentas.banco is
  'Banco de la cuenta; null para efectivo o cuentas creadas antes de esta migración sin banco conocido';

-- Las cuentas que ya tienen números del BCP (o lo dicen en el nombre) son del BCP.
update cuentas c
   set banco = 'BCP'
 where c.tipo <> 'efectivo'
   and (exists (select 1 from cuenta_identificadores i
                 where i.cuenta_id = c.id and i.banco = 'BCP')
        or c.nombre ilike '%bcp%');

alter table cuenta_identificadores
    add column categoria text
        check (categoria in ('clasica', 'oro', 'platinum', 'signature', 'infinite')),
    add column programa text
        check (programa in ('latam_pass', 'qore'));

alter table cuenta_identificadores
    add constraint chk_modelo_solo_tarjetas
        check ((categoria is null and programa is null)
               or tipo in ('tarjeta_debito', 'tarjeta_credito'));

comment on column cuenta_identificadores.categoria is 'Categoría de la tarjeta (Platinum, Oro…)';
comment on column cuenta_identificadores.programa is 'Programa o marca asociada (LATAM Pass, Qore…)';

commit;

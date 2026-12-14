-- =========================================================
-- 04 · Red de pago de cada tarjeta (Visa, Mastercard, Amex, Diners)
-- La red es de la tarjeta, no de la cuenta: solo los números de tipo
-- tarjeta la llevan. Es opcional; sin red, la tarjeta se muestra sin logo.
-- =========================================================
begin;

alter table cuenta_identificadores
    add column red text
        check (red in ('visa', 'mastercard', 'amex', 'diners'));

alter table cuenta_identificadores
    add constraint chk_red_solo_tarjetas
        check (red is null or tipo in ('tarjeta_debito', 'tarjeta_credito'));

comment on column cuenta_identificadores.red is
  'Red de pago de la tarjeta; null en números de cuenta o si no se indicó';

commit;

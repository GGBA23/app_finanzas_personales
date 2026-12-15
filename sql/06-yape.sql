-- =========================================================
-- 06 · Yape: el celular como número asociado a una cuenta
-- Los correos de Yape no dicen de qué cuenta salió el dinero; solo los
-- últimos 3 dígitos del celular del yapero. Ese número, asociado a la
-- cuenta BCP afiliada a Yape, permite registrar los yapeos solos.
-- =========================================================
begin;

alter table cuenta_identificadores
    drop constraint if exists cuenta_identificadores_tipo_check;
alter table cuenta_identificadores
    add constraint cuenta_identificadores_tipo_check
        check (tipo in ('cuenta', 'tarjeta_debito', 'tarjeta_credito', 'yape'));

alter table cuenta_identificadores
    drop constraint if exists cuenta_identificadores_ultimos_digitos_check;
alter table cuenta_identificadores
    add constraint cuenta_identificadores_ultimos_digitos_check
        check (
            (tipo = 'yape' and ultimos_digitos ~ '^[0-9]{3}$')
            or (tipo <> 'yape' and ultimos_digitos ~ '^[0-9]{4}$')
        );

comment on table cuenta_identificadores is
  'Últimos 4 dígitos de cuentas y tarjetas (3 del celular para Yape), para asociar correos a una cuenta';

commit;

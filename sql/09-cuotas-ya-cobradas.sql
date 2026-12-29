-- =========================================================
-- 09 · Numeración de las cuotas como en el estado de cuenta
-- compras_cuotas.cuotas guarda solo las que faltaban al registrarla: una compra
-- que iba en la 7 de 18 se veía como "1 de 12".
--   · cuotas_pagadas: las que el banco ya había cobrado antes de registrarla.
--     Solo sirve para numerar; no suma a la deuda ni a los gastos.
-- =========================================================
begin;

alter table compras_cuotas
    add column if not exists cuotas_pagadas integer not null default 0
        check (cuotas_pagadas between 0 and 59);

comment on column compras_cuotas.cuotas_pagadas is
    'Cuotas ya cobradas antes de registrar la compra; solo para numerar';

commit;

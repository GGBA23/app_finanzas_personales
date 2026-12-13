-- =========================================================
-- Seguridad: RLS + vistas con security_invoker
-- Ejecutar UNA VEZ en el SQL Editor del proyecto Supabase de finanzas
-- personales, después del esquema base.
--
-- Por qué: las tablas creadas por SQL nacen SIN Row Level Security. La
-- anon key viaja en el navegador, así que sin RLS cualquiera con la URL
-- del proyecto puede leer y escribir tus cuentas y movimientos.
--
-- Esta app tiene un solo dueño, así que la regla es simple:
-- cualquier usuario autenticado tiene acceso total; anónimo, ninguno.
-- =========================================================

alter table cuentas        enable row level security;
alter table categorias     enable row level security;
alter table recurrencias   enable row level security;
alter table transacciones  enable row level security;

-- Acceso total para sesiones autenticadas (el dueño de la app)
drop policy if exists "acceso_autenticado" on cuentas;
create policy "acceso_autenticado" on cuentas
    for all to authenticated using (true) with check (true);

drop policy if exists "acceso_autenticado" on categorias;
create policy "acceso_autenticado" on categorias
    for all to authenticated using (true) with check (true);

drop policy if exists "acceso_autenticado" on recurrencias;
create policy "acceso_autenticado" on recurrencias
    for all to authenticated using (true) with check (true);

drop policy if exists "acceso_autenticado" on transacciones;
create policy "acceso_autenticado" on transacciones
    for all to authenticated using (true) with check (true);

-- Sin políticas para `anon`: RLS lo bloquea todo. Se revocan además los
-- privilegios que Supabase otorga por defecto, como segunda barrera.
revoke all on cuentas, categorias, recurrencias, transacciones from anon;
revoke all on vw_saldos_cuentas, vw_credito_disponible from anon;

-- Las vistas se ejecutan con los permisos de quien las creó (postgres),
-- lo que saltaría el RLS de las tablas de abajo. security_invoker las
-- hace correr con los permisos de quien consulta.
alter view vw_saldos_cuentas    set (security_invoker = on);
alter view vw_credito_disponible set (security_invoker = on);

grant select on vw_saldos_cuentas, vw_credito_disponible to authenticated;

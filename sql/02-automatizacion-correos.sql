-- =========================================================
-- Automatización: registro de movimientos desde correos del banco
-- Ejecutar UNA VEZ en el SQL Editor, después de 01-rls-y-vistas.sql.
-- =========================================================

-- -------------------------------
-- 1. Números asociados a cada cuenta
--    (últimos 4 dígitos del número de cuenta o de las tarjetas)
-- -------------------------------
create table cuenta_identificadores (
    id               bigint generated always as identity primary key,
    cuenta_id        bigint not null references cuentas(id) on delete cascade,
    tipo             text not null check (tipo in ('cuenta', 'tarjeta_debito', 'tarjeta_credito')),
    ultimos_digitos  text not null check (ultimos_digitos ~ '^[0-9]{4}$'),
    banco            text not null default 'BCP',
    creado_en        timestamptz not null default now(),

    -- Un mismo número (del mismo tipo y banco) no puede apuntar a dos cuentas:
    -- así un correo nunca se asigna a la cuenta equivocada.
    unique (banco, tipo, ultimos_digitos)
);

create index idx_identificadores_cuenta on cuenta_identificadores (cuenta_id);

comment on table cuenta_identificadores is
  'Últimos 4 dígitos de cuentas y tarjetas, para asociar correos del banco a una cuenta';

-- -------------------------------
-- 2. Reglas de categoría por comercio o destinatario
-- -------------------------------
create table reglas_categoria (
    id            bigint generated always as identity primary key,
    patron        text not null check (length(trim(patron)) >= 2),
    categoria_id  bigint not null references categorias(id) on delete cascade,
    creado_en     timestamptz not null default now(),
    unique (patron)
);

comment on table reglas_categoria is
  'Si el comercio o destinatario de un correo contiene el patrón, se usa esta categoría';

-- -------------------------------
-- 3. Eventos de entrada (cada correo recibido)
-- -------------------------------
create table eventos_entrada (
    id                bigint generated always as identity primary key,
    origen            text not null default 'correo' check (origen in ('correo')),
    banco             text not null default 'BCP',
    mensaje_id        text not null unique,          -- id del mensaje en Gmail
    asunto            text,
    recibido_en       timestamptz,
    formato           text,                          -- consumo_debito, transferencia_terceros, ...
    numero_operacion  text,
    datos             jsonb,                         -- campos extraídos del correo
    texto             text,                          -- cuerpo en texto plano, para re-procesar
    estado            text not null default 'pendiente'
                      check (estado in ('pendiente', 'registrado', 'descartado', 'error')),
    motivo            text,                          -- por qué quedó pendiente o en error
    creado_en         timestamptz not null default now(),
    actualizado_en    timestamptz not null default now()
);

-- Un mismo número de operación del banco solo se registra una vez.
create unique index uq_eventos_operacion
    on eventos_entrada (banco, numero_operacion)
    where numero_operacion is not null;

create index idx_eventos_estado on eventos_entrada (estado);

comment on table eventos_entrada is
  'Correos del banco recibidos; los que no se pueden registrar solos quedan pendientes de revisión';

-- -------------------------------
-- 4. Transacciones: vínculo con el evento y nuevo origen 'correo'
-- -------------------------------
alter table transacciones
    add column evento_id bigint unique references eventos_entrada(id) on delete set null;

alter table transacciones drop constraint if exists transacciones_origen_registro_check;
alter table transacciones add constraint transacciones_origen_registro_check
    check (origen_registro in ('telegram', 'manual', 'recurrente', 'correo'));

-- -------------------------------
-- 5. Seguridad: mismas reglas que el resto de tablas
-- -------------------------------
alter table cuenta_identificadores enable row level security;
alter table reglas_categoria       enable row level security;
alter table eventos_entrada        enable row level security;

create policy "acceso_autenticado" on cuenta_identificadores
    for all to authenticated using (true) with check (true);
create policy "acceso_autenticado" on reglas_categoria
    for all to authenticated using (true) with check (true);
create policy "acceso_autenticado" on eventos_entrada
    for all to authenticated using (true) with check (true);

revoke all on cuenta_identificadores, reglas_categoria, eventos_entrada from anon;

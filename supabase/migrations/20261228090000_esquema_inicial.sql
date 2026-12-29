-- Gestia Jurídica · esquema inicial
-- Ejecutar antes que las migraciones de RLS y Storage.
-- Todas las tablas aíslan los datos por propietario mediante owner_id + RLS.

-- Funciones auxiliares -------------------------------------------------------

create or replace function public.gestia_set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Asigna una referencia EXP-AAAA-NNNN por propietario cuando la inserción no la
-- indica. La migración de datos locales conserva las referencias originales.
create or replace function public.gestia_asignar_referencia_expediente()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_anio text := to_char(now(), 'YYYY');
  v_siguiente integer;
begin
  if new.referencia is null or btrim(new.referencia) = '' then
    select coalesce(
      max(nullif(substring(e.referencia from '([0-9]+)$'), '')::integer),
      0
    ) + 1
    into v_siguiente
    from public.expedientes e
    where e.owner_id = new.owner_id
      and e.referencia like 'EXP-' || v_anio || '-%';

    new.referencia := 'EXP-' || v_anio || '-' || lpad(v_siguiente::text, 4, '0');
  end if;
  return new;
end;
$$;

-- Clientes -------------------------------------------------------------------

create table if not exists public.clientes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  legacy_id text,
  nombre text not null check (char_length(btrim(nombre)) between 2 and 200),
  tipo text not null check (tipo in ('particular', 'empresa')),
  nif text not null check (char_length(btrim(nif)) >= 5),
  email text not null check (char_length(btrim(email)) >= 5 and position('@' in email) > 1),
  telefono text not null check (char_length(btrim(telefono)) >= 6),
  ciudad text not null check (char_length(btrim(ciudad)) >= 2),
  estado text not null default 'activo' check (estado in ('activo', 'inactivo')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint clientes_owner_legacy_unique unique (owner_id, legacy_id),
  constraint clientes_id_owner_unique unique (id, owner_id)
);

create index if not exists clientes_owner_nombre_idx
  on public.clientes (owner_id, nombre);

drop trigger if exists gestia_clientes_updated_at on public.clientes;
create trigger gestia_clientes_updated_at
  before update on public.clientes
  for each row execute function public.gestia_set_updated_at();

-- Expedientes ----------------------------------------------------------------

create table if not exists public.expedientes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  legacy_id text,
  referencia text not null check (referencia ~ '^EXP-[0-9]{4}-[0-9]{4,}$'),
  titulo text not null check (char_length(btrim(titulo)) >= 4),
  cliente_id uuid not null,
  materia text not null check (
    materia in ('laboral', 'civil', 'mercantil', 'familia', 'administrativo', 'penal')
  ),
  juzgado text not null check (char_length(btrim(juzgado)) >= 3),
  estado text not null default 'abierto' check (
    estado in ('abierto', 'en_tramite', 'suspendido', 'cerrado')
  ),
  responsable text not null check (char_length(btrim(responsable)) >= 2),
  fecha_apertura timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint expedientes_owner_referencia_unique unique (owner_id, referencia),
  constraint expedientes_owner_legacy_unique unique (owner_id, legacy_id),
  constraint expedientes_id_owner_unique unique (id, owner_id),
  constraint expedientes_cliente_owner_fk
    foreign key (cliente_id, owner_id)
    references public.clientes (id, owner_id)
    on update cascade
    on delete restrict
);

create index if not exists expedientes_owner_fecha_idx
  on public.expedientes (owner_id, fecha_apertura desc);
create index if not exists expedientes_owner_cliente_idx
  on public.expedientes (owner_id, cliente_id);

drop trigger if exists gestia_expedientes_referencia on public.expedientes;
create trigger gestia_expedientes_referencia
  before insert on public.expedientes
  for each row execute function public.gestia_asignar_referencia_expediente();

drop trigger if exists gestia_expedientes_updated_at on public.expedientes;
create trigger gestia_expedientes_updated_at
  before update on public.expedientes
  for each row execute function public.gestia_set_updated_at();

-- Documentos (metadatos; el binario vive en Storage) --------------------------

create table if not exists public.documentos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  legacy_id text,
  nombre text not null check (char_length(btrim(nombre)) >= 3),
  formato text not null check (formato in ('pdf', 'docx', 'xlsx', 'jpg')),
  categoria text not null check (
    categoria in ('demanda', 'contrato', 'escrito', 'prueba', 'resolucion', 'poder')
  ),
  tamano_bytes bigint not null default 0 check (
    tamano_bytes >= 0 and tamano_bytes <= 15728640
  ),
  expediente_id uuid not null,
  subido_por text not null check (char_length(btrim(subido_por)) >= 2),
  fecha_subida timestamptz not null default now(),
  storage_path text,
  archivo_disponible boolean not null default false,
  mime_type text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint documentos_owner_legacy_unique unique (owner_id, legacy_id),
  constraint documentos_id_owner_unique unique (id, owner_id),
  constraint documentos_storage_path_unique unique (storage_path),
  constraint documentos_archivo_coherente check (
    (archivo_disponible and storage_path is not null)
    or (not archivo_disponible and storage_path is null)
  ),
  constraint documentos_storage_path_owner_check check (
    storage_path is null
    or split_part(storage_path, '/', 1) = owner_id::text
  ),
  constraint documentos_expediente_owner_fk
    foreign key (expediente_id, owner_id)
    references public.expedientes (id, owner_id)
    on update cascade
    on delete cascade
);

create index if not exists documentos_owner_fecha_idx
  on public.documentos (owner_id, fecha_subida desc);
create index if not exists documentos_owner_expediente_idx
  on public.documentos (owner_id, expediente_id);

drop trigger if exists gestia_documentos_updated_at on public.documentos;
create trigger gestia_documentos_updated_at
  before update on public.documentos
  for each row execute function public.gestia_set_updated_at();

-- Agenda ---------------------------------------------------------------------

create table if not exists public.eventos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  legacy_id text,
  titulo text not null check (char_length(btrim(titulo)) >= 4),
  tipo text not null check (tipo in ('vista', 'plazo', 'reunion', 'diligencia')),
  inicio timestamptz not null,
  todo_el_dia boolean not null default false,
  lugar text not null check (char_length(btrim(lugar)) >= 2),
  expediente_id uuid,
  descripcion text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint eventos_owner_legacy_unique unique (owner_id, legacy_id),
  constraint eventos_id_owner_unique unique (id, owner_id),
  constraint eventos_expediente_owner_fk
    foreign key (expediente_id, owner_id)
    references public.expedientes (id, owner_id)
    on update cascade
    on delete cascade
);

create index if not exists eventos_owner_inicio_idx
  on public.eventos (owner_id, inicio);
create index if not exists eventos_owner_expediente_idx
  on public.eventos (owner_id, expediente_id);

drop trigger if exists gestia_eventos_updated_at on public.eventos;
create trigger gestia_eventos_updated_at
  before update on public.eventos
  for each row execute function public.gestia_set_updated_at();

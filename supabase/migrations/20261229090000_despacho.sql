-- Gestia Jurídica · datos del despacho
-- Una fila por usuario. Migración aditiva: no modifica tablas existentes.

create table if not exists public.despachos (
  owner_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  nombre text not null check (char_length(btrim(nombre)) between 2 and 120),
  nif text not null default '' check (char_length(nif) <= 20),
  direccion text not null default '' check (char_length(direccion) <= 200),
  ciudad text not null default '' check (char_length(ciudad) <= 120),
  telefono text not null default '' check (char_length(telefono) <= 20),
  email text not null default '' check (char_length(email) <= 254),
  web text not null default '' check (char_length(web) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists gestia_despachos_updated_at on public.despachos;
create trigger gestia_despachos_updated_at
  before update on public.despachos
  for each row execute function public.gestia_set_updated_at();

alter table public.despachos enable row level security;

-- La aplicación no borra el despacho: no se concede delete.
revoke all on table public.despachos from anon, authenticated;
grant select, insert, update on table public.despachos to authenticated;

drop policy if exists gestia_despachos_select on public.despachos;
create policy gestia_despachos_select
  on public.despachos for select to authenticated
  using ((select auth.uid()) = owner_id);

drop policy if exists gestia_despachos_insert on public.despachos;
create policy gestia_despachos_insert
  on public.despachos for insert to authenticated
  with check ((select auth.uid()) = owner_id);

drop policy if exists gestia_despachos_update on public.despachos;
create policy gestia_despachos_update
  on public.despachos for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

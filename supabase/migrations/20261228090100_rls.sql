-- Gestia Jurídica · Row Level Security
-- Cada usuario autenticado solo puede leer y modificar sus propias filas.
-- El rol anon no recibe privilegios sobre las tablas.

alter table public.clientes enable row level security;
alter table public.expedientes enable row level security;
alter table public.documentos enable row level security;
alter table public.eventos enable row level security;

revoke all on table public.clientes from anon;
revoke all on table public.expedientes from anon;
revoke all on table public.documentos from anon;
revoke all on table public.eventos from anon;

grant select, insert, update, delete on table public.clientes to authenticated;
grant select, insert, update, delete on table public.expedientes to authenticated;
grant select, insert, update, delete on table public.documentos to authenticated;
grant select, insert, update, delete on table public.eventos to authenticated;

-- Clientes -------------------------------------------------------------------

drop policy if exists gestia_clientes_select on public.clientes;
create policy gestia_clientes_select
  on public.clientes for select to authenticated
  using ((select auth.uid()) = owner_id);

drop policy if exists gestia_clientes_insert on public.clientes;
create policy gestia_clientes_insert
  on public.clientes for insert to authenticated
  with check ((select auth.uid()) = owner_id);

drop policy if exists gestia_clientes_update on public.clientes;
create policy gestia_clientes_update
  on public.clientes for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

drop policy if exists gestia_clientes_delete on public.clientes;
create policy gestia_clientes_delete
  on public.clientes for delete to authenticated
  using ((select auth.uid()) = owner_id);

-- Expedientes ----------------------------------------------------------------

drop policy if exists gestia_expedientes_select on public.expedientes;
create policy gestia_expedientes_select
  on public.expedientes for select to authenticated
  using ((select auth.uid()) = owner_id);

drop policy if exists gestia_expedientes_insert on public.expedientes;
create policy gestia_expedientes_insert
  on public.expedientes for insert to authenticated
  with check ((select auth.uid()) = owner_id);

drop policy if exists gestia_expedientes_update on public.expedientes;
create policy gestia_expedientes_update
  on public.expedientes for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

drop policy if exists gestia_expedientes_delete on public.expedientes;
create policy gestia_expedientes_delete
  on public.expedientes for delete to authenticated
  using ((select auth.uid()) = owner_id);

-- Documentos -----------------------------------------------------------------

drop policy if exists gestia_documentos_select on public.documentos;
create policy gestia_documentos_select
  on public.documentos for select to authenticated
  using ((select auth.uid()) = owner_id);

drop policy if exists gestia_documentos_insert on public.documentos;
create policy gestia_documentos_insert
  on public.documentos for insert to authenticated
  with check ((select auth.uid()) = owner_id);

drop policy if exists gestia_documentos_update on public.documentos;
create policy gestia_documentos_update
  on public.documentos for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

drop policy if exists gestia_documentos_delete on public.documentos;
create policy gestia_documentos_delete
  on public.documentos for delete to authenticated
  using ((select auth.uid()) = owner_id);

-- Agenda ---------------------------------------------------------------------

drop policy if exists gestia_eventos_select on public.eventos;
create policy gestia_eventos_select
  on public.eventos for select to authenticated
  using ((select auth.uid()) = owner_id);

drop policy if exists gestia_eventos_insert on public.eventos;
create policy gestia_eventos_insert
  on public.eventos for insert to authenticated
  with check ((select auth.uid()) = owner_id);

drop policy if exists gestia_eventos_update on public.eventos;
create policy gestia_eventos_update
  on public.eventos for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

drop policy if exists gestia_eventos_delete on public.eventos;
create policy gestia_eventos_delete
  on public.eventos for delete to authenticated
  using ((select auth.uid()) = owner_id);

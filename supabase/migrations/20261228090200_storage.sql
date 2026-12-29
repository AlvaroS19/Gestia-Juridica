-- Gestia Jurídica · bucket privado de documentos y políticas de Storage
-- Los objetos se guardan en: <auth.uid()>/<documento_id>/<archivo>
-- Solo el propietario de la primera carpeta puede leer, subir, sustituir o borrar.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'documentos',
  'documentos',
  false,
  15728640,
  array[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'image/jpeg'
  ]
)
on conflict (id) do update
set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists gestia_documentos_storage_select on storage.objects;
create policy gestia_documentos_storage_select
  on storage.objects for select to authenticated
  using (
    bucket_id = 'documentos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists gestia_documentos_storage_insert on storage.objects;
create policy gestia_documentos_storage_insert
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'documentos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists gestia_documentos_storage_update on storage.objects;
create policy gestia_documentos_storage_update
  on storage.objects for update to authenticated
  using (
    bucket_id = 'documentos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'documentos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists gestia_documentos_storage_delete on storage.objects;
create policy gestia_documentos_storage_delete
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'documentos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

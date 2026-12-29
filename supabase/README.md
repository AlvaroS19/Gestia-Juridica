# Supabase · Gestia Jurídica

Esta carpeta contiene la configuración local y las migraciones SQL de Supabase. La aplicación funciona en modo local si no hay variables de entorno; con `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` en `.env.local` pasa a modo Supabase.

## Migraciones

1. `20261228090000_esquema_inicial.sql`: tablas `clientes`, `expedientes`, `documentos` y `eventos`, restricciones, índices, FKs por `owner_id` y triggers (referencia `EXP-AAAA-NNNN` y `updated_at`).
2. `20261228090100_rls.sql`: habilita RLS, revoca privilegios a `anon` y crea políticas por usuario autenticado.
3. `20261228090200_storage.sql`: crea el bucket privado `documentos` (15 MB; PDF, DOCX, XLSX y JPG) y políticas por carpeta de usuario.

## Estado del proyecto demo

En el proyecto Supabase demo enlazado las tres migraciones están aplicadas (`supabase migration list` las muestra como coincidentes), el usuario de prueba está confirmado y los datos ficticios están cargados: 15 clientes, 13 expedientes, 13 documentos con archivo en el bucket privado `documentos` y 11 actuaciones.

La Edge Function `analizar-expediente` de `supabase/functions/` usa Groq en sustitución de Gemini, **solo en local: no está desplegada** y el secreto `GROQ_API_KEY` no está configurado. Una función desplegada anteriormente seguiría usando Gemini.

## Asistente IA (Edge Function)

La función `analizar-expediente` necesita estos secretos/entorno en Supabase:

- `GROQ_API_KEY` (obligatorio): clave de Groq, solo como secreto de la función. El modelo (`openai/gpt-oss-20b`) está fijado en el código.
- `SUPABASE_URL` y `SUPABASE_ANON_KEY` (o `SUPABASE_PUBLISHABLE_KEY`): los proporciona el entorno de Edge Functions.

Despliegue manual cuando se quiera activar (pendiente):

```bash
read -rsp "Clave de Groq: " CLAVE; echo
supabase secrets set GROQ_API_KEY="$CLAVE"
unset CLAVE
supabase functions deploy analizar-expediente
```

Para volver a la versión con Gemini, consulta `respaldo-gemini/LEEME.md`.

No hace falta migración SQL. Si el secreto no existe, la función responde con un error controlado de IA no disponible. La función valida el JWT del usuario, consulta con RLS (sin `service_role`), no lee Storage, no escribe en la base de datos ni registra el contenido analizado. Antes de usar datos reales, revisa la cuota y las condiciones de tratamiento de datos de Groq.

## Aplicar en otro proyecto remoto

Cuando quieras conectar un proyecto nuevo:

```bash
# 1. Autenticar la CLI si aún no lo has hecho
supabase login

# 2. Vincular el proyecto (sustituye <project-ref> por la Reference ID)
supabase link --project-ref <project-ref>

# 3. Revisar el diff y aplicar las migraciones
supabase db push
```

También puedes pegar el contenido de las tres migraciones en orden en el SQL Editor del panel de Supabase. No uses el `service_role` en el frontend.

## Configuración manual recomendada en el panel

- **Authentication → Providers → Email**: activar Email. Desactivar nuevos registros públicos («Allow new users to sign up» / `enable_signup`), porque los usuarios se crean manualmente.
- **Authentication → Users**: crear el primer usuario con email y contraseña. Opcionalmente, en *User Metadata* añadir `full_name` y `rol` para personalizar el nombre y el cargo mostrados (si faltan, se usan el email y «Usuario»).
- **Authentication → URL Configuration**: añadir la URL de la app (`http://localhost:5173` en desarrollo y el dominio real en producción). El registro público está desactivado en el proyecto demo.
- **Storage**: comprobar que el bucket `documentos` ha quedado privado. No marcar «Public bucket».
- Si aplicas las migraciones manualmente, ejecuta primero el esquema, después RLS y finalmente Storage.

## Verificación rápida

- `select tablename from pg_tables where schemaname = 'public' and tablename in ('clientes','expedientes','documentos','eventos');`
- `select relname, relrowsecurity from pg_class where relname in ('clientes','expedientes','documentos','eventos');`
- `select id, public, file_size_limit, allowed_mime_types from storage.buckets where id = 'documentos';`

## Notas de seguridad

- La clave pública (`sb_publishable_...`) puede ir en el frontend; las operaciones quedan limitadas por RLS.
- Las claves secretas (`sb_secret_...`), `service_role` y `GROQ_API_KEY` no deben usarse en variables `VITE_*` ni compartirse. `GROQ_API_KEY` solo se configura como secreto de la Edge Function.
- La CLI puede usar Docker para `supabase start` en local; esto no conecta con el proyecto remoto.

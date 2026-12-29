# Supabase · Gestia Jurídica

Esta carpeta contiene la configuración local y las migraciones SQL de Supabase. La aplicación funciona en modo local si no hay variables de entorno; con `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` en `.env.local` pasa a modo Supabase.

## Migraciones

1. `20261228090000_esquema_inicial.sql`: tablas `clientes`, `expedientes`, `documentos` y `eventos`, restricciones, índices, FKs por `owner_id` y triggers (referencia `EXP-AAAA-NNNN` y `updated_at`).
2. `20261228090100_rls.sql`: habilita RLS, revoca privilegios a `anon` y crea políticas por usuario autenticado.
3. `20261228090200_storage.sql`: crea el bucket privado `documentos` (15 MB; PDF, DOCX, XLSX y JPG) y políticas por carpeta de usuario.
4. `20261229090000_despacho.sql`: tabla `despachos` (una fila por usuario) con RLS. `authenticated` puede leer, crear y actualizar la suya, no borrarla. Es aditiva: no modifica datos existentes.

El nombre visible del usuario se guarda en los metadatos de Supabase Auth y no necesita migración.

## Estado del proyecto demo

En el proyecto demo están aplicadas las cuatro migraciones (`supabase migration list` las muestra como coincidentes).

La Edge Function `analizar-expediente` está **desplegada y activa**, y coincide con el código del repositorio (comprobado el 29/12/2026). Usa Groq con el modelo `openai/gpt-oss-20b` y el secreto `GROQ_API_KEY` está configurado. El código actual ya no usa Gemini. Publicar cambios del frontend no requiere volver a desplegar la función.

## Asistente IA (Edge Function)

La función `analizar-expediente` necesita estos secretos/entorno en Supabase:

- `GROQ_API_KEY` (obligatorio): clave de Groq, solo como secreto de la función. El modelo (`openai/gpt-oss-20b`) está fijado en el código.
- `SUPABASE_URL` y `SUPABASE_ANON_KEY` (o `SUPABASE_PUBLISHABLE_KEY`): los proporciona el entorno de Edge Functions.

Solo si cambia el código de la función, o para configurarla en otro proyecto:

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

También puedes pegar el contenido de las cuatro migraciones en orden en el SQL Editor del panel de Supabase. No uses el `service_role` en el frontend.

## Configuración manual recomendada en el panel

- **Authentication → Providers → Email**: activar Email. Desactivar nuevos registros públicos («Allow new users to sign up» / `enable_signup`), porque los usuarios se crean manualmente.
- **Authentication → Users**: crear el primer usuario con email y contraseña. Opcionalmente, en *User Metadata* añadir `full_name` y `rol` para personalizar el nombre y el cargo mostrados (si faltan, se usan el email y «Usuario»).
- **Authentication → URL Configuration**: añadir la URL de la app (`http://localhost:5173` en desarrollo y el dominio real en producción). El registro público está desactivado en el proyecto demo.
- **Storage**: comprobar que el bucket `documentos` ha quedado privado. No marcar «Public bucket».
- Si aplicas las migraciones manualmente, respeta el orden por fecha del nombre de archivo.

## Verificación rápida

- `select tablename from pg_tables where schemaname = 'public' and tablename in ('clientes','expedientes','documentos','eventos','despachos');`
- `select relname, relrowsecurity from pg_class where relname in ('clientes','expedientes','documentos','eventos','despachos');`
- `select id, public, file_size_limit, allowed_mime_types from storage.buckets where id = 'documentos';`

## Notas de seguridad

- La clave pública (`sb_publishable_...`) puede ir en el frontend; las operaciones quedan limitadas por RLS.
- Las claves secretas (`sb_secret_...`), `service_role` y `GROQ_API_KEY` no deben usarse en variables `VITE_*` ni compartirse. `GROQ_API_KEY` solo se configura como secreto de la Edge Function.
- La CLI puede usar Docker para `supabase start` en local; esto no conecta con el proyecto remoto.

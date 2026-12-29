# Gestia Jurídica — CRM jurídico para despachos de abogados

Gestia Jurídica es una aplicación web para organizar el trabajo diario de un despacho: clientes, expedientes, documentos y agenda en un único panel. Funciona en **modo local** sin servidor y puede conectarse a un proyecto propio de **Supabase** para trabajar con autenticación real, RLS y almacenamiento privado de archivos. En modo Supabase incluye un asistente que analiza los datos estructurados de cada expediente mediante una Edge Function y Groq (`openai/gpt-oss-20b`), sin exponer la clave del modelo en el navegador.

## Demo

- **Aplicación publicada:** se indica en el mensaje de entrega. Para publicarla desde cero, consulta [Despliegue](#despliegue).
- **Cuenta de prueba:** `alvarodelsalpers@gmail.com`. La contraseña se facilita en el mensaje de entrega y no se guarda en este repositorio.
- **Proyecto Supabase:** enlazado y con las tres migraciones aplicadas. El bucket `documentos` es privado.
- **Datos cargados:** 15 clientes, 13 expedientes, 13 documentos con archivo y 11 actuaciones, todos pertenecientes a la cuenta de prueba.
- **Archivos demo:** PDF, XLSX, DOCX y JPG ficticios, identificados como documentos sin validez legal.
- **Asistente IA:** la implementación local usa Groq en lugar de Gemini. **Esa versión todavía no está desplegada**; una función desplegada anteriormente seguiría usando Gemini.

## Estado actual

La aplicación está completa de extremo a extremo en local y preparada para Supabase:

- **Inicio**: panel diario con próximas actuaciones, expedientes en curso, accesos directos y resumen del despacho.
- **Clientes**: listado con búsqueda y filtros, alta, edición y ficha de detalle con expedientes y documentos.
- **Expedientes**: listado, alta, edición, ficha con documentos y actuaciones, y eliminación en cascada avisando de los elementos vinculados.
- **Documentos**: subida, apertura, descarga, edición de metadatos, sustitución de archivo, eliminación y generación de archivos ficticios para los documentos de ejemplo en modo local.
- **Agenda**: vistas, plazos, reuniones y diligencias; alta, edición y eliminación.
- **Búsqueda global**: clientes, expedientes y documentos desde la barra superior.
- **Configuración**: datos del despacho, equipo, estado del almacenamiento, restablecimiento local e importación de datos locales a Supabase.
- **Autenticación**: acceso de demostración en modo local y login email/contraseña con Supabase Auth en modo nube, con rutas protegidas.
- **Asistente IA en expedientes**: en la ficha de cada expediente (modo Supabase) se puede analizar bajo demanda la información estructurada del expediente, el cliente y sus actuaciones para obtener un resumen, partes, fechas importantes, actuaciones con fecha pasada y futura, comprobaciones sugeridas e información que podría ser útil.

## Modos de funcionamiento

### Modo local (por defecto)

Si no existen `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY`, o si la configuración no es válida, la app arranca en modo local:

- No crea cliente Supabase ni realiza peticiones externas.
- Los registros se guardan en `localStorage` bajo `gestia-juridica:datos:v1`.
- Los archivos se guardan en IndexedDB (`gestia-juridica-archivos`).
- El acceso es de demostración: no hay autenticación real ni datos protegidos.
- Se incluyen datos ficticios iniciales.

### Modo Supabase

Con ambas variables configuradas correctamente, la app usa Supabase para todo:

- **Auth**: login email/contraseña; no hay registro público en la interfaz. Los usuarios se crean manualmente en el panel de Supabase.
- **Base de datos**: tablas `clientes`, `expedientes`, `documentos` y `eventos` (actuaciones), aisladas por `owner_id` mediante RLS.
- **Storage**: bucket privado `documentos`; cada archivo se guarda bajo `<uid>/<documento_id>/<archivo>`. Límite de 15 MB y formatos PDF, DOCX, XLSX y JPG.
- **Sesión**: las rutas quedan protegidas por el router guard; al cerrar sesión se limpia la caché en memoria y nunca se borran los datos locales del navegador.
- **Migración**: desde Configuración se pueden importar los datos locales a la cuenta de forma explícita, repetible e idempotente.
- **Asistente IA**: la Edge Function `analizar-expediente` valida la sesión del usuario, recupera los datos con RLS y llama a Groq del lado servidor. Sin `GROQ_API_KEY` configurada, la acción devuelve un aviso de IA no disponible y no inventa resultados.

Si las variables están incompletas, la clave tiene formato secreto o la URL no es válida, la app permanece en modo local y muestra el error de configuración en Login y Configuración sin conectarse a ningún servidor.

## Tecnología

- Vue 3 + TypeScript 6 estricto + Vite 8
- Pinia 4 y Vue Router 5
- CSS propio con variables de diseño
- [Lucide](https://lucide.dev/) para iconografía
- [Inter Variable](https://fontsource.org/fonts/inter-variable) autoalojada
- `@supabase/supabase-js` 2 para Auth, PostgREST, Storage y Edge Functions
- `localStorage` + IndexedDB para el modo local
- Supabase CLI (para migraciones y despliegue de Edge Functions; no hace falta para ejecutar la app)
- Supabase Edge Functions (Deno) y API de Groq para el asistente IA opcional

## Puesta en marcha

Requiere Node.js y npm.

```bash
npm install
npm run dev
```

Sin variables de entorno arranca directamente en modo local. Scripts disponibles:

```bash
npm run dev        # servidor de desarrollo
npm run type-check # comprobación de tipos con vue-tsc
npm run build      # comprobación de tipos y build de producción
npm run preview    # previsualización del build
npm run test:local # pruebas locales con Vite SSR (sin navegador)
```

## Despliegue

La app es una SPA estática: se compila con `npm run build` y se publica la carpeta `dist/`. El repositorio incluye `vercel.json` y `public/_redirects` para que las rutas de Vue Router funcionen al recargar o entrar directamente en `/clientes`, `/expedientes`, etc.

En Vercel, Netlify o Cloudflare Pages:

1. Conecta el repositorio y usa `npm run build` como comando de build y `dist` como directorio de salida.
2. Configura `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` como variables de entorno del proyecto. No uses claves secretas.
3. Publica y añade el dominio final en Supabase: *Authentication → URL Configuration*.
4. Comprueba en la URL publicada el login, la navegación directa a una ficha, la recarga de página y la apertura de un documento.

## Configurar Supabase

1. Copia `.env.example` a `.env.local`:

   ```bash
   cp .env.example .env.local
   ```

2. Completa las variables con los datos de **Project Settings → API** de tu proyecto Supabase:

   ```env
   VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```

   Usa únicamente la **Publishable key**. Nunca pongas una clave `sb_secret_...`, `service_role` ni contraseñas en variables `VITE_*` ni las compartas. Las variables `VITE_*` quedan incluidas en el bundle del frontend.

3. Reinicia `npm run dev`. La app pasará al login de Supabase y mostrará error si hay datos incorrectos.

4. Aplica las migraciones SQL en tu proyecto remoto. Consulta [supabase/README.md](supabase/README.md) para el detalle y los comandos (`supabase link`, `supabase db push`). En el proyecto demo enlazado las tres migraciones de `supabase/migrations/` ya están aplicadas y verificadas.

5. En el panel de Supabase:
   - Desactiva el registro público de nuevos usuarios (*Authentication → Providers → Email / Allow new users to sign up*).
   - Crea manualmente el primer usuario en **Authentication → Users**.
   - Opcionalmente añade en su *User Metadata* los campos `full_name` y `rol` para mostrar nombre y cargo (si faltan se usan el email y «Usuario»).
   - Añade la URL de la app en *Authentication → URL Configuration*.
   - Comprueba que el bucket `documentos` es privado.

6. Para activar el asistente IA, configura el secreto y despliega la Edge Function (no requiere migraciones nuevas). Publica también el frontend, que separa las actuaciones pasadas y futuras:

   ```bash
   read -rsp "Clave de Groq: " CLAVE; echo
   supabase secrets set GROQ_API_KEY="$CLAVE"
   unset CLAVE
   supabase functions deploy analizar-expediente
   ```

   `GROQ_API_KEY` es un secreto de la Edge Function: no debe ponerse en variables `VITE_*`, en el frontend ni en el repositorio. Estos pasos están pendientes.

## Importar datos locales a Supabase

En modo Supabase, entra en **Configuración → Importar datos locales**. La importación:

- Se ejecuta solo tras confirmación explícita en un diálogo.
- Copia clientes, expedientes, documentos, actuaciones y los archivos reales disponibles en IndexedDB.
- Conserva las referencias `EXP-AAAA-NNNN`, fechas y metadatos originales mediante `legacy_id`.
- **No borra** `localStorage`, IndexedDB ni los datos locales originales.
- Es repetible e idempotente: detecta lo ya importado por `legacy_id` y no duplica registros; si un archivo falló, se puede reintentar.
- Los documentos de ejemplo sin archivo se importan como metadatos con `archivo_disponible = false`; se pueden adjuntar después desde Editar.
- Muestra un informe con creados, existentes, archivos subidos y incidencias. Los fallos de la importación no interrumpen el resto de registros.

## Rutas

| Ruta | Vista |
| --- | --- |
| `/login` | Acceso (email/contraseña en nube; demostración en local) |
| `/dashboard` | Inicio |
| `/clientes` | Listado de clientes |
| `/clientes/:id` | Ficha de cliente |
| `/expedientes` | Listado de expedientes |
| `/expedientes/:id` | Ficha de expediente |
| `/documentos` | Repositorio de documentos |
| `/agenda` | Agenda de actuaciones |
| `/configuracion` | Configuración, almacenamiento e importación |

## Uso de la IA

- **En el producto:** en modo Supabase, la ficha de un expediente ofrece la acción **«Analizar expediente con IA»**. El navegador envía solo el identificador del expediente; la Edge Function `analizar-expediente` exige un JWT válido y carga los datos permitidos por RLS.
- **Qué hace el código y qué hace el modelo:** las fechas importantes, las anomalías de fechas y las comprobaciones de vistas y plazos las calcula el código. El modelo (`openai/gpt-oss-20b` en Groq) solo redacta el resumen y propone datos que podrían ser útiles, que no son requisitos.
- **Cómo se usa:** pulsa la acción en la ficha del expediente; el resultado muestra carga y errores comprensibles y se puede volver a generar. Los análisis no se guardan en la base de datos.
- **Seguridad y alcance:** `GROQ_API_KEY` vive solo como secreto de la Edge Function. Se envían a Groq datos estructurados del expediente, incluidos el nombre del cliente y las descripciones (no su NIF, email ni teléfono como campos). No usa `service_role`, no lee archivos adjuntos, no escribe registros y no registra el contenido analizado. Las respuestas con fechas que no constan se rechazan.
- **Límites:** un intento por análisis, 20 s de plazo, 16 KB de datos y 1.024 tokens de salida. La cuota depende del plan de Groq y no hay límite por usuario. El análisis es una ayuda y requiere revisión profesional.
- **En el desarrollo:** se ha utilizado **opencode**, un asistente de programación con IA, para implementar y revisar código, proponer la arquitectura, redactar las pruebas locales y preparar la documentación. Las decisiones de producto, los datos y la validación final corresponden al autor del proyecto.

## Mejoras con más tiempo

1. **Ampliar el asistente con IA:** análisis de archivos adjuntos, extracción de plazos y partes desde documentos y borradores de escritos, manteniendo la revisión humana obligatoria.
2. **Equipo y permisos:** cuentas multiusuario por despacho, roles y asignación de expedientes.
3. **Avisos y plazos:** notificaciones por email o calendario para vencimientos y actuaciones.
4. **Portal del cliente:** acceso limitado para consultar el estado de sus asuntos y compartir documentación.
5. **Más formatos y firma:** soporte para más tipos de archivo, vista previa en el navegador y firma electrónica.
6. **Auditoría y copias:** historial de cambios y exportación/backup de la cuenta.

## Persistencia, seguridad y límites

### Local

- Registros en `localStorage` (`gestia-juridica:datos:v1`); archivos en IndexedDB (`gestia-juridica-archivos`).
- Formatos admitidos: PDF, DOCX, XLSX y JPG; máximo 15 MB.
- Los documentos de ejemplo iniciales no tienen archivo binario asociado; se pueden completar con archivos ficticios desde **Documentos → Completar archivos demo**, o adjuntar uno propio desde Editar. Los archivos generados conservan el formato y el nombre originales y llevan la marca de documento ficticio.
- Un cliente con expedientes no se puede eliminar. Al eliminar un expediente se borran en cascada sus documentos y actuaciones, con aviso previo.
- Si el navegador bloquea `localStorage` o se queda sin cuota, la app sigue funcionando en memoria y muestra el error en Configuración.
- Restablecer datos de ejemplo solo está disponible en modo local y borra también IndexedDB.

### Supabase

- Todas las tablas tienen `owner_id` con `default auth.uid()` y RLS por `auth.uid()`. El rol `anon` no tiene privilegios.
- Las claves foráneas compuestas `(id, owner_id)` impiden relacionar filas de usuarios distintos.
- La referencia de expediente se genera en servidor con un trigger por propietario; el cliente reintenta si hay colisión.
- Los archivos solo son accesibles por el propietario de la primera carpeta de la ruta; el bucket es privado.
- Eliminar un expediente borra en cascada documentos y actuaciones; el repositorio intenta borrar los objetos de Storage asociados.
- En modo nube no existe el botón de restablecer datos para evitar borrar información de la cuenta.
- Los datos del despacho y el equipo no se sincronizan en Supabase; el equipo visible en modo nube se limita a la cuenta autenticada.

## Estructura del proyecto

```text
src/
├── components/
│   ├── agenda/       # Tarjeta de actuación
│   ├── dashboard/    # Acciones rápidas del panel de inicio
│   ├── documentos/   # Lista reutilizable de documentos con acciones
│   ├── ia/           # Panel de análisis IA del expediente
│   ├── forms/        # Formularios modales (cliente, expediente, documento, evento)
│   ├── layout/       # Sidebar, topbar, búsqueda, notificaciones y perfil
│   └── ui/           # Botones, modal, badges, avisos, estados vacíos, toast
├── composables/      # Búsqueda en URL, cierre de popovers, apertura de archivos
├── router/           # Rutas y guard de autenticación
├── services/
│   ├── mock/         # Datos ficticios iniciales
│   ├── ia/           # Cliente del asistente IA
│   ├── nube/         # Configuración, auth, mapeo, repositorio y migración Supabase
│   ├── archivos.ts   # IndexedDB local
│   ├── datosLocales.ts
│   └── supabase.ts   # Cliente Supabase perezoso (solo si está configurado)
├── stores/           # Datos híbridos local/nube, sesión y estado de interfaz
├── styles/           # Tokens, componentes y layout
├── types/            # Tipos compartidos
├── utils/            # Archivos, fechas, formato, etiquetas y texto
└── views/            # Vistas de página
public/
├── favicon.svg
└── _redirects        # fallback SPA para Netlify/Cloudflare Pages
scripts/
└── pruebas-locales.mjs
supabase/
├── config.jsonc
├── functions/
│   ├── _shared/analisisExpediente.ts
│   └── analizar-expediente/   # handler.ts e index.ts (Edge Function)
├── migrations/
│   ├── 20261228090000_esquema_inicial.sql
│   ├── 20261228090100_rls.sql
│   └── 20261228090200_storage.sql
└── README.md
```

## Comprobaciones realizadas

```bash
npm run type-check
npm run build
npm run test:local
```

`test:local` (30 pruebas) valida configuración, cliente Supabase no inicializado sin variables, utilidades de archivos, mapeo, autenticación, CRUD del store local, migración idempotente con repositorio falso, incidencias, SSR de formularios y del panel IA, y la Edge Function con Supabase y red simulados. Las pruebas del asistente con los expedientes ficticios se ejecutan con `node --test evaluacion-ia/pruebas*.mjs`. El build de producción se genera en `dist/`.

En el proyecto Supabase demo enlazado se han comprobado las tres migraciones aplicadas, el usuario confirmado, 15 clientes, 13 expedientes, 13 documentos con archivo en Storage y 11 actuaciones. La versión de la Edge Function con Groq no está desplegada. Queda pendiente repetir la prueba E2E en la URL pública una vez desplegada.

# Gestia Jurídica — CRM jurídico para despachos

Aplicación web para organizar el trabajo diario de un despacho: clientes, expedientes, documentos y agenda. Funciona en **modo local**, sin servidor, o conectada a un proyecto de **Supabase** con autenticación, aislamiento de datos por usuario y almacenamiento privado. En modo Supabase puede analizar un expediente con IA.

## Probar la demo

### En local, sin cuenta ni configuración

```bash
npm install
npm run dev
```

Abre la dirección que muestra la terminal (por defecto `http://localhost:5173`) y pulsa el botón de acceso: el formulario ya viene relleno. Todos los datos son ficticios y se guardan solo en tu navegador.

Recorrido sugerido:

1. **Inicio:** próximas actuaciones y expedientes en curso.
2. **Clientes → ficha:** expedientes y documentos vinculados.
3. **Expedientes → ficha:** documentos y actuaciones; crea una actuación.
4. **Documentos:** pulsa «Completar archivos demo» y abre o descarga uno.
5. **Configuración:** cambia el nombre del despacho y tu nombre; recarga la página.

El análisis con IA no está disponible en modo local.

### En la versión publicada

Aplicación: <https://gestia-juridica.vercel.app/>

Las credenciales de la cuenta de prueba se facilitan aparte; no se guardan en este repositorio. No introduzcas datos personales reales en la demo.

## Funcionalidades

- **Inicio:** próximas actuaciones, expedientes en curso, accesos directos y resumen.
- **Clientes:** listado con búsqueda y filtros, alta, edición, ficha y eliminación (no si tiene expedientes).
- **Expedientes:** alta, edición, ficha y eliminación, avisando de los documentos y actuaciones que se borran con él.
- **Documentos:** subida, apertura, descarga, edición, sustitución de archivo y eliminación. PDF, DOCX, XLSX y JPG, máximo 15 MB.
- **Agenda:** vistas, plazos, reuniones y diligencias.
- **Búsqueda global:** clientes, expedientes y documentos.
- **Configuración:**
  - Datos del despacho editables: nombre (obligatorio), NIF, teléfono, dirección, ciudad, correo de contacto y web.
  - Nombre visible del usuario, independiente del correo. Si no se ha definido, se deduce del correo.
  - Estado del almacenamiento, importación de datos locales a Supabase y, en modo local, restablecimiento.
- **Análisis de expedientes con IA** (modo Supabase): ver [Análisis con IA](#análisis-con-ia).

El correo, la contraseña y el cargo no se editan desde la aplicación.

## Limitaciones conocidas

- **Una cuenta, un espacio de datos.** No hay despachos con varios usuarios, roles ni equipo compartido. Cada cuenta tiene sus propios datos del despacho.
- **Las notificaciones de la barra superior son de ejemplo**, también con una cuenta de Supabase. No hay avisos de plazos.
- **Sin gestión de cuentas:** no hay registro, recuperación ni cambio de contraseña en la interfaz.
- **Cambiar el nombre visible no actualiza registros anteriores**, como el responsable de un expediente ya creado.
- **Sin control de ediciones simultáneas:** si se edita lo mismo en dos dispositivos, prevalece el último guardado.
- **IA:** no lee los archivos adjuntos, puede equivocarse y depende de la cuota de Groq. No hay límite de uso por usuario.
- Sin historial de cambios, copias de seguridad desde la aplicación, firma electrónica ni portal de cliente.

## Instalación y ejecución

Requiere Node.js 20.19+ o 22.12+ y npm.

```bash
npm install         # dependencias
npm run dev         # servidor de desarrollo
npm run type-check  # comprobación de tipos
npm run test:local  # pruebas locales
npm run build       # tipos y build de producción en dist/
npm run preview     # previsualizar el build
```

## Variables de entorno

Para el modo Supabase, copia `.env.example` a `.env.local` y completa:

| Variable | Dónde se usa | Contenido |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Frontend | Project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Frontend | Publishable key |

Todo lo que empieza por `VITE_` acaba en el navegador: **nunca** pongas ahí claves `sb_secret_...`, `service_role`, contraseñas ni la clave de Groq.

La clave de Groq (`GROQ_API_KEY`) se configura solo como secreto de la Edge Function. `SUPABASE_URL` y `SUPABASE_ANON_KEY` las proporciona el entorno de Edge Functions.

Si las variables `VITE_*` faltan o no son válidas, la aplicación arranca en modo local y, si están mal, muestra el motivo.

## Arquitectura

```text
Navegador (Vue + Pinia)
 ├─ modo local ──► localStorage (registros) + IndexedDB (archivos)
 └─ modo Supabase
      ├─ Auth ............ sesión y nombre visible
      ├─ Postgres + RLS .. clientes, expedientes, documentos, eventos, despachos
      ├─ Storage ......... bucket privado «documentos»
      └─ Edge Function analizar-expediente ──► Groq
```

- **Frontend:** Vue 3, TypeScript, Vite, Pinia, Vue Router, CSS propio, iconos Lucide y tipografía Inter alojada en la propia aplicación.
- **Servicios:** Supabase (Auth, Postgres, Storage, Edge Functions) y la API de Groq. La aplicación se publica como sitio estático.

```text
src/
├── components/   # Interfaz (incluye configuracion/, forms/, ia/, layout/, ui/)
├── views/        # Páginas
├── stores/       # Datos, sesión y estado de interfaz
├── services/     # Supabase, almacenamiento local, IA y datos de ejemplo
├── utils/  types/  composables/  router/  styles/
scripts/          # Pruebas locales
supabase/         # Migraciones y Edge Function
evaluacion-ia/    # Banco de evaluación de la IA con expedientes ficticios
```

## Autenticación, datos y almacenamiento

- **Acceso:** correo y contraseña con Supabase Auth y rutas protegidas. Los usuarios se crean en el panel de Supabase. El modo local es una demostración sin autenticación ni protección.
- **Nombre visible:** metadato `full_name` del usuario. Es un dato de presentación; no interviene en los permisos.
- **Aislamiento:** todas las tablas tienen RLS por `auth.uid()`; el rol `anon` no tiene privilegios. Las claves foráneas compuestas impiden relacionar datos de cuentas distintas.
- **Archivos:** bucket privado; cada archivo se guarda en `<uid>/<documento_id>/<archivo>` y solo su propietario puede acceder.
- **Cierre de sesión:** se vacían los datos de la cuenta en memoria. Los datos locales del navegador no se borran.
- **Importación:** desde Configuración se copian los datos locales a la cuenta, con confirmación, sin borrar el origen y sin duplicar al repetirla.

La configuración de un proyecto nuevo y las migraciones están en [supabase/README.md](supabase/README.md).

## Análisis con IA

En la ficha de un expediente, «Analizar expediente con IA» muestra resumen, partes, fechas, actuaciones pasadas y futuras, comprobaciones sugeridas e información que podría ser útil.

- El navegador envía solo el identificador del expediente. La función valida la sesión y lee los datos con RLS.
- **El código calcula** las fechas, las anomalías entre fechas y las comprobaciones. **El modelo** (`openai/gpt-oss-20b`) solo redacta el resumen y propone datos útiles, que no son requisitos.
- Se envían a Groq datos del expediente, **incluidos el nombre del cliente y las descripciones** (no los campos NIF, correo ni teléfono). Revisa las condiciones de tratamiento de datos de Groq antes de usar datos reales.
- No modifica ni guarda datos y no lee archivos. Rechaza respuestas con fechas que no constan.
- Un intento por análisis, 20 s de plazo, 16 KB de datos y 1.024 tokens de salida.
- El resultado requiere revisión profesional.

Activarlo requiere el secreto `GROQ_API_KEY` y desplegar la función (ver [supabase/README.md](supabase/README.md)). Que el código esté en el repositorio no implica que esa versión esté desplegada.

## Publicar

1. Aplica las migraciones pendientes en Supabase (`supabase db push`), **antes** de publicar el frontend.
2. Publica el sitio: comando `npm run build`, carpeta `dist`, con las dos variables `VITE_*`. `vercel.json` y `public/_redirects` permiten recargar cualquier ruta.
3. Añade el dominio en Supabase: *Authentication → URL Configuration*.
4. Si cambió la Edge Function: `supabase functions deploy analizar-expediente`.
5. Comprueba en la URL publicada: inicio de sesión, recarga de una ficha, apertura de un documento, guardado de Configuración y análisis con IA.

## Rutas

| Ruta | Vista |
| --- | --- |
| `/login` | Acceso |
| `/dashboard` | Inicio |
| `/clientes`, `/clientes/:id` | Clientes y ficha |
| `/expedientes`, `/expedientes/:id` | Expedientes y ficha |
| `/documentos` | Documentos |
| `/agenda` | Agenda |
| `/configuracion` | Despacho, perfil y almacenamiento |

## Pruebas

- `npm run test:local` (34): configuración, mapeo, autenticación, almacenamiento local, migración, datos del despacho y nombre visible, renderizado de formularios y la Edge Function con Supabase y red simulados.
- `node --test evaluacion-ia/pruebas*.mjs` (38): asistente de IA con expedientes ficticios, sin clave ni red.

Ninguna de las dos sustituye la comprobación en la aplicación publicada.

## Desarrollo asistido por IA

Se ha utilizado **opencode**, un asistente de programación con IA, para implementar y revisar código, proponer la arquitectura, redactar pruebas y preparar la documentación. Las decisiones de producto, los datos y la validación final corresponden al autor del proyecto.

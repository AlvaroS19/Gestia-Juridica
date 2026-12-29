# Gestia Jurídica

CRM para despachos de abogados: clientes, expedientes, documentos y agenda en un solo panel, con un asistente de IA que analiza cada expediente.

**Aplicación publicada:** <https://gestia-juridica.vercel.app/>

El usuario y la contraseña de prueba se facilitan junto con la entrega; no se guardan en el repositorio. La cuenta tiene clientes, expedientes, documentos y actuaciones **ficticios**. No introduzcas datos personales reales.

## Qué he construido

- **Inicio:** próximas actuaciones, expedientes en curso y acciones rápidas.
- **Clientes y expedientes:** alta, edición, eliminación, búsqueda, filtros y fichas relacionadas entre sí.
- **Documentos:** subida, apertura, descarga y sustitución (PDF, DOCX, XLSX y JPG, máximo 15 MB).
- **Agenda:** vistas, plazos, reuniones y diligencias.
- **Buscador global** y **configuración** de los datos del despacho y del nombre del usuario.
- **Acceso y privacidad:** inicio de sesión, datos aislados por usuario y archivos en almacenamiento privado.
- **Análisis con IA:** resume un expediente, separa actuaciones pasadas y futuras, avisa de fechas que no cuadran y propone comprobaciones.

### Prueba rápida

1. Entra y revisa el panel de inicio.
2. Crea un cliente, un expediente y una actuación.
3. Abre un expediente y pulsa **Analizar expediente con IA**.
4. Descarga un documento y usa el buscador.

## Cómo está organizado

Vue 3, TypeScript, Pinia y Vite en el frontend (publicado en Vercel). Supabase para autenticación, base de datos, archivos y la función de IA.

```text
src/
├── views/         Páginas
├── components/    Formularios, documentos, IA y diseño
├── stores/        Datos, sesión y estado de la interfaz
├── services/      Supabase, almacenamiento local y datos de ejemplo
└── utils/         Validaciones y formato
supabase/
├── migrations/    Tablas, permisos (RLS) y almacenamiento
└── functions/     Edge Function analizar-expediente
evaluacion-ia/     Banco de pruebas de la IA con casos ficticios
scripts/           Pruebas locales
```

Decisiones principales:

- **Seguridad en la base de datos:** RLS en todas las tablas; cada usuario solo accede a sus filas y archivos.
- **La clave de la IA nunca llega al navegador:** la llamada se hace desde la Edge Function.
- **El código calcula lo que se puede calcular:** fechas, anomalías y comprobaciones no dependen del modelo, que solo redacta el resumen y sugiere datos útiles.
- **Modo local:** sin configurar Supabase, la app funciona con datos de ejemplo guardados en el navegador.

## Herramientas de IA utilizadas

| Herramienta | Para qué |
| --- | --- |
| [OpenCode](https://opencode.ai) con modelos Claude (Anthropic) | Asistente de programación: arquitectura, implementación, revisión, pruebas y documentación |
| Groq, modelo `openai/gpt-oss-20b` | La función de análisis de expedientes dentro de la aplicación |
| Banco de evaluación propio (Gemini, Mistral, OpenRouter y Groq) | Comparar modelos y ajustar el prompt antes de elegir proveedor |

Las decisiones de producto y la validación final son del autor. El análisis de la IA puede equivocarse y requiere revisión profesional. Envía a Groq datos del expediente, incluidos el nombre del cliente y las notas.

## Qué mejoraría con más tiempo

1. **Despachos con varios usuarios**, roles y asignación de expedientes.
2. **Avisos de plazos** por correo o calendario; las notificaciones actuales son de ejemplo.
3. **Gestión de cuentas:** registro, recuperación y cambio de contraseña.
4. **IA sobre los documentos adjuntos**, con límite de uso por usuario.
5. **Historial de cambios**, copias de seguridad y control de ediciones simultáneas.
6. **Pruebas de extremo a extremo** automatizadas en cada publicación.

## Ejecutar en local

Requiere Node.js 20.19+ o 22.12+.

```bash
npm install
npm run dev
```

Arranca en modo local, sin cuenta ni claves. Para conectarlo a tu Supabase, copia `.env.example` a `.env.local` y sigue [supabase/README.md](supabase/README.md). Nunca pongas claves secretas en variables `VITE_*`.

```bash
npm run type-check
npm run test:local                  # 34 pruebas de la aplicación
node --test evaluacion-ia/pruebas*.mjs   # 38 pruebas de la IA
npm run build
```

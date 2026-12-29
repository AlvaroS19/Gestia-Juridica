# Evaluación de modelos (temporal)

Compara `gemini-3.8-flash` (razonamiento `low`) con `gemini-3.5-flash-lite` (`minimal`) usando **solo tres expedientes ficticios**. No accede a la base de datos, no usa Supabase y no cambia la aplicación. Requiere Node 24 (probado con 24.20).

## Comprobar sin clave ni red

```bash
node --test evaluacion-ia/pruebas*.mjs
```

## Ejecutar de verdad (6 llamadas)

En tu propia terminal, sin pegar la clave en ningún chat ni archivo:

```bash
cd /home/alvaro/LEXFLOW
read -rsp "Clave de Gemini: " CLAVE; echo
GEMINI_API_KEY="$CLAVE" node evaluacion-ia/ejecutar.mjs
unset CLAVE
```

Argumentos:

- `--config=<id>`: ejecuta solo `flash-3.8-low`, `flash-lite-3.5-minimal`, `mistral-small-4-eu-minimal`, `gemma-4-openrouter-free` o `groq-gpt-oss-20b-low`. Sin él se ejecutan las dos de Gemini; las demás solo si se piden.
- `--pausa=<0-120>`: segundos de espera entre llamadas (0 por defecto). No reintenta y no cuenta en la latencia.
- `--repeticiones=<1|2|3>`: veces que se ejecuta cada caso (1 por defecto). Con las dos de Gemini, `3` son 18 llamadas.

Un argumento desconocido detiene la ejecución sin llamar a nadie. No hay reintentos; cada llamada tiene un máximo de 90 s.

## Segunda ronda: solo Flash-Lite (9 llamadas)

Tres casos × tres repeticiones, sin llamar a 3.8 Flash:

```bash
cd /home/alvaro/LEXFLOW
read -rsp "Clave de Gemini: " CLAVE; echo
GEMINI_API_KEY="$CLAVE" node evaluacion-ia/ejecutar.mjs --config=flash-lite-3.5-minimal --repeticiones=3
unset CLAVE
```

Cada ejecución crea una carpeta nueva y conserva las anteriores. Con una sola configuración, la revisión ya no es a ciegas entre modelos.

## Mistral Small 4 en la UE (9 llamadas)

```bash
cd /home/alvaro/LEXFLOW
read -rsp "Clave de Mistral: " CLAVE; echo
MISTRAL_API_KEY="$CLAVE" node evaluacion-ia/ejecutar.mjs --config=mistral-small-4-eu-minimal --repeticiones=3
unset CLAVE
```

- Destino: `https://api.eu.mistral.ai`, modelo `mistral-small-2603`.
- `reasoning_effort` es `none`: el modelo no admite `minimal` ([documentación](https://docs.mistral.ai/inference/conversations/reasoning)).
- Requiere una cuenta con uso de API habilitado; según [la documentación](https://docs.mistral.ai/admin/user-management-finops/tier), el modo gratuito responde `402`. El endpoint regional tiene recargo.
- Por verificar: disponibilidad del modelo en el endpoint europeo y aceptación de `maxItems` y `format` del esquema (un `http_400`/`http_422` aparecerá en el informe).
- No informa los tokens de razonamiento por separado.

Para comparar con Gemini hay que poner lado a lado los informes de las dos ejecuciones.

## Gemma 4 mediante OpenRouter (9 llamadas)

```bash
cd /home/alvaro/LEXFLOW
read -rsp "Clave de OpenRouter: " CLAVE; echo
OPENROUTER_API_KEY="$CLAVE" node evaluacion-ia/ejecutar.mjs --config=gemma-4-openrouter-free --repeticiones=3
unset CLAVE
```

- Modelo `google/gemma-4-26b-a4b-it:free`, razonamiento desactivado.
- **No es una comparación idéntica:** el modelo gratuito admite `response_format` JSON pero no un esquema obligatorio, así que el esquema se añade como texto detrás del prompt común. Eso suma tokens de entrada.
- [Límites gratuitos](https://openrouter.ai/docs/api_reference/limits): 20 peticiones por minuto y 50 al día (1000 con al menos 10 créditos comprados). Un `429` puede deberse a esto o al proveedor.
- El proveedor listado es Google AI Studio y no hay endpoint europeo en esta configuración. Solo datos ficticios: revisa en tu cuenta la opción sobre [entrenamiento con prompts](https://openrouter.ai/docs/guides/privacy/provider-logging).

## Groq GPT-OSS 20B (9 llamadas)

```bash
cd /home/alvaro/LEXFLOW
read -rsp "Clave de Groq: " CLAVE; echo
GROQ_API_KEY="$CLAVE" node evaluacion-ia/ejecutar.mjs --config=groq-gpt-oss-20b-low --repeticiones=3 --pausa=30
unset CLAVE
```

- Modelo `openai/gpt-oss-20b`, `reasoning_effort: low`, JSON Schema con `strict: true`.
- Con la pausa tarda algo más de 4 minutos. El [plan gratuito](https://console.groq.com/docs/rate-limits) publica 8.000 tokens por minuto; si aparece `429`, sube la pausa a 60.
- Por verificar: que el modo estricto acepte `maxItems` y `format` (un `http_400` aparecerá en el informe).
- Groq [no retiene los datos por defecto](https://console.groq.com/docs/your-data), con excepciones; cuando los retiene, es en EE. UU. Solo datos ficticios.

## Prompt v2 y revisión de contenido

- `anomalias.mjs` calcula en código las anomalías de fechas y las envía como `comprobacionesAutomaticas`.
- `contenido.mjs` revisa cada respuesta (actos procesales sin base, carencias falsas, anomalías omitidas, consecuencias jurídicas, origen de fechas, prioridades) y la consistencia entre repeticiones. Son patrones de texto: pueden fallar y no sustituyen la revisión manual.
- Temperatura 0 para todos los proveedores. Los resultados anteriores usan el prompt v1 y 0,2: no son comparables directamente.

Segunda evaluación con Groq: el mismo comando de la sección de Groq.

## Resultados (`resultados/<fecha>/`)

1. `revision-ciega.md`: puntúa las respuestas **antes** de mirar lo demás.
2. `informe.md`: latencia, errores, tokens, validez y detectores de invención.
3. `clave-ciega.json`: a qué modelo corresponde cada código.
4. `resultados.json`: datos completos.

La salida facturable incluye los tokens de razonamiento además de los de salida.

## Límites

- Tres muestras por modelo solo detectan fallos evidentes.
- No mide el trayecto desde Supabase.
- El prompt es una variante del de producción: no hay comparación con el actual.
- Los detectores automáticos no sustituyen la revisión manual.

## Por verificar antes de usar los resultados

Tipo de clave (gratuita o de pago), cuotas, tarifas vigentes y condiciones de privacidad.

## Añadir otro proveedor

Crear `proveedores/<nombre>.mjs` con `generar(peticion, signal)` devolviendo los mismos campos que `gemini.mjs`, y en `ejecutar.mjs` añadir la configuración, elegir el adaptador y permitir su dominio. No reutilizar la clave de un proveedor en otro.

## Eliminar

```bash
rm -rf evaluacion-ia
```

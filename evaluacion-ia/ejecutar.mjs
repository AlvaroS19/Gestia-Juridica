import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import path from 'node:path'
import { CASOS } from './casos.mjs'
import { construirPeticion, VERSION_PROMPT } from './prompt.mjs'
import { evaluar } from './evaluar.mjs'
import { medirConsistencia } from './contenido.mjs'
import { crearAdaptadorGemini } from './proveedores/gemini.mjs'
import { crearAdaptadorMistral } from './proveedores/mistral.mjs'
import { crearAdaptadorOpenRouter } from './proveedores/openrouter.mjs'
import { crearAdaptadorGroq } from './proveedores/groq.mjs'

export const CONFIGURACIONES = [
  { id: 'flash-3.8-low', modelo: 'gemini-3.8-flash', nivelRazonamiento: 'low' },
  { id: 'flash-lite-3.5-minimal', modelo: 'gemini-3.5-flash-lite', nivelRazonamiento: 'minimal' },
  // mistral-small-2603 no admite "minimal": "none" es su nivel mínimo documentado.
  {
    id: 'mistral-small-4-eu-minimal', proveedor: 'mistral', modelo: 'mistral-small-2603',
    nivelRazonamiento: 'none', soloSiSePide: true,
  },
  {
    id: 'gemma-4-openrouter-free', proveedor: 'openrouter', modelo: 'google/gemma-4-26b-a4b-it:free',
    nivelRazonamiento: 'none', soloSiSePide: true,
  },
  {
    id: 'groq-gpt-oss-20b-low', proveedor: 'groq', modelo: 'openai/gpt-oss-20b',
    nivelRazonamiento: 'low', soloSiSePide: true,
  },
]

// Cada proveedor tiene su clave, su adaptador y un único destino permitido.
const PROVEEDORES = {
  gemini: {
    variable: 'GEMINI_API_KEY',
    origen: 'https://generativelanguage.googleapis.com',
    crear: crearAdaptadorGemini,
  },
  mistral: {
    variable: 'MISTRAL_API_KEY',
    origen: 'https://api.eu.mistral.ai',
    crear: crearAdaptadorMistral,
  },
  openrouter: {
    variable: 'OPENROUTER_API_KEY',
    origen: 'https://openrouter.ai',
    crear: crearAdaptadorOpenRouter,
  },
  groq: {
    variable: 'GROQ_API_KEY',
    origen: 'https://api.groq.com',
    crear: crearAdaptadorGroq,
  },
}
const proveedorDe = (config) => PROVEEDORES[config.proveedor ?? 'gemini']
const PLAZO_MS = 90_000

/** Nombre de la variable de entorno con la clave que necesita esta ejecución. */
export function variableDeClave(config) {
  return proveedorDe(seleccionar(config)[0]).variable
}

/** Admite --config=<id>, --repeticiones=<1|2|3> y --pausa=<segundos>. Cualquier otra cosa detiene la ejecución. */
export function leerArgumentos(argumentos) {
  const opciones = {}
  for (const argumento of argumentos) {
    const [, nombre, valor] = argumento.match(/^--(config|repeticiones|pausa)=(.*)$/) ?? []
    if (!nombre || nombre in opciones) throw new Error(`Argumento no válido o repetido: ${argumento}`)
    opciones[nombre] = nombre === 'config' ? valor : valor === '' ? NaN : Number(valor)
  }
  return opciones
}

function seleccionar(config) {
  // Sin --config solo se ejecutan las de Gemini: nunca se mezclan claves.
  if (config === undefined) return CONFIGURACIONES.filter((c) => !c.soloSiSePide)
  const elegidas = CONFIGURACIONES.filter((c) => c.id === config)
  if (!elegidas.length) {
    throw new Error(`--config desconocida. Disponibles: ${CONFIGURACIONES.map((c) => c.id).join(', ')}.`)
  }
  return elegidas
}

export async function ejecutar({
  apiKey,
  config,
  repeticiones = 1,
  pausa = 0,
  esperar = (ms) => new Promise((resolver) => setTimeout(resolver, ms)),
  fetch: pedir = fetch,
  directorio = path.join(path.dirname(fileURLToPath(import.meta.url)), 'resultados'),
  registrar = console.log,
}) {
  const configuraciones = seleccionar(config)
  if (!apiKey) throw new Error(`Falta la variable de entorno ${variableDeClave(config)}.`)
  if (![1, 2, 3].includes(repeticiones)) throw new Error('--repeticiones admite 1, 2 o 3.')
  if (!(pausa >= 0 && pausa <= 120)) throw new Error('--pausa admite de 0 a 120 segundos.')

  const soloOrigen = (origen) => (url, opciones) => {
    if (new URL(url).origin !== origen) throw new Error('Destino no permitido.')
    return pedir(url, { ...opciones, redirect: 'error' })
  }

  const resultados = []
  for (let repeticion = 1; repeticion <= repeticiones; repeticion += 1) {
    for (const [indice, caso] of CASOS.entries()) {
      const peticion = construirPeticion(caso.contexto)
      // Se alterna el orden para no favorecer siempre al mismo modelo.
      const orden = (indice + repeticion) % 2 ? configuraciones : [...configuraciones].reverse()
      for (const config of orden) {
        const { crear, origen } = proveedorDe(config)
        const adaptador = crear({ apiKey, ...config, fetch: soloOrigen(origen) })
        // Espacia las llamadas para respetar límites por minuto; no repite ninguna.
        if (pausa && resultados.length) await esperar(pausa * 1000)
        const inicio = performance.now()
        const signal = AbortSignal.timeout(PLAZO_MS)
        let respuesta
        let fallo = null
        try {
          respuesta = await adaptador.generar(peticion, signal)
          if (respuesta.statusHttp !== 200) fallo = `http_${respuesta.statusHttp}`
        } catch {
          fallo = signal.aborted ? 'tiempo_agotado' : 'red_o_respuesta_ilegible'
        }
        const latenciaMs = Math.round(performance.now() - inicio)
        resultados.push({
          caso: caso.id,
          config: config.id,
          versionPrompt: VERSION_PROMPT,
          repeticion,
          latenciaMs,
          fallo,
          ...respuesta,
          evaluacion: fallo ? null : evaluar(caso, peticion.datos, respuesta),
        })
        registrar(`${caso.id} · ${config.id} · ${fallo ?? 'ok'} · ${latenciaMs} ms`)
      }
    }
  }

  const carpeta = path.join(directorio, new Date().toISOString().replace(/[:.]/g, '-'))
  await mkdir(carpeta, { recursive: true })
  const { revision, clave } = revisionCiega(resultados)
  await Promise.all([
    writeFile(path.join(carpeta, 'resultados.json'), JSON.stringify(resultados, null, 2)),
    writeFile(path.join(carpeta, 'informe.md'), informe(resultados)),
    writeFile(path.join(carpeta, 'revision-ciega.md'), revision),
    writeFile(path.join(carpeta, 'clave-ciega.json'), JSON.stringify(clave, null, 2)),
  ])
  return { carpeta, resultados }
}

function informe(resultados) {
  const n = (valor) => valor ?? '—'
  const lista = (valores) => (valores?.length ? valores.join(', ') : '—')
  const ejecutadas = CONFIGURACIONES.filter((c) => resultados.some((r) => r.config === c.id))
  const resumen = ejecutadas.map(({ id }) => {
    const propios = resultados.filter((r) => r.config === id)
    const correctos = propios.filter((r) => !r.fallo)
    const ms = correctos.map((r) => r.latenciaMs).sort((a, b) => a - b)
    const mitad = Math.floor(ms.length / 2)
    const mediana = ms.length ? (ms.length % 2 ? ms[mitad] : Math.round((ms[mitad - 1] + ms[mitad]) / 2)) : null
    return `| ${id} | ${propios.length} | ${propios.length - correctos.length} | ${n(mediana)} | ${n(ms.at(-1))} | ${correctos.filter((r) => r.evaluacion.jsonValido).length} | ${correctos.filter((r) => r.evaluacion.aceptadoPorGestia).length} |`
  })
  const detalle = resultados.map((r) => {
    const e = r.evaluacion
    const t = r.tokens ?? {}
    const si = (valor) => (valor === null || valor === undefined ? '—' : valor ? 'sí' : 'NO')
    return `| ${r.caso} | ${r.config} | ${r.repeticion} | ${r.fallo ?? 'ok'} | ${r.latenciaMs} | ${n(r.motivoFin)} | ${n(t.entrada)} | ${n(t.salida)} | ${n(t.razonamiento)} | ${si(e?.jsonValido)} | ${si(e?.aceptadoPorGestia)} | ${lista(e?.fechasInventadas)} | ${lista(e?.cifrasNoPresentes)} | ${lista(e?.alertas)} | ${si(e?.detectaContradiccion)} |`
  })
  const errores = resultados.filter((r) => r.error).map((r) => `- ${r.caso} · ${r.config}: ${r.error}`)
  const total = (valor) => (Array.isArray(valor) ? valor.length : '—')
  const contenido = resultados.filter((r) => r.evaluacion?.contenido).map((r) => {
    const c = r.evaluacion.contenido
    return `| ${r.caso} | ${r.config} | ${r.repeticion} | ${total(c.actosSinBase)} | ${total(c.sinVerboDeComprobacion)} | ${lista(c.faltantesFalsos)} | ${lista(c.anomaliasOmitidas)} | ${total(c.consecuenciasJuridicas)} | ${lista(c.origenConfuso)} | ${total(c.prioridadesArtificiales)} |`
  })
  const consistencia = ejecutadas.flatMap(({ id }) => CASOS.map((caso) => {
    const json = resultados
      .filter((r) => r.config === id && r.caso === caso.id && r.evaluacion?.jsonValido)
      .map((r) => JSON.parse(r.texto))
    const c = medirConsistencia(json)
    const si = (valor) => (valor ? 'sí' : 'NO')
    return c
      ? `| ${caso.id} | ${id} | ${c.respuestas} | ${si(c.mismasFechas)} | ${si(c.mismasPrioridades)} | ${si(c.mismaInformacionFaltante)} | ${c.similitudSugerencias} |`
      : `| ${caso.id} | ${id} | ${json.length} | — | — | — | — |`
  }))
  return `# Comparación con datos ficticios

Prompt: ${VERSION_PROMPT}

Las columnas de invención son detectores automáticos: no encontrar nada no demuestra que no haya hechos inventados. Completa la revisión manual.

| Configuración | Llamadas | Errores | Mediana ms | Máximo ms | JSON válido | Aceptado por Gestia |
|---|---|---|---|---|---|---|
${resumen.join('\n')}

| Caso | Configuración | Rep. | Estado | ms | Fin | Entrada | Salida | Razonamiento | JSON | Gestia | Fechas inventadas | Cifras nuevas | Alertas | Contradicción detectada |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
${detalle.join('\n')}

## Revisión de contenido (orientativa, el detalle está en resultados.json)

| Caso | Configuración | Rep. | Actos sin base | Sin verbo de comprobación | Faltantes falsos | Anomalías omitidas | Consecuencias jurídicas | Origen confuso | Prioridades artificiales |
|---|---|---|---|---|---|---|---|---|---|
${contenido.join('\n')}

## Consistencia entre repeticiones

Similitud: 1 = mismas palabras en las sugerencias. Con menos de 2 respuestas válidas no se calcula.

| Caso | Configuración | Respuestas | Mismas fechas | Mismas prioridades | Misma información faltante | Similitud de sugerencias |
|---|---|---|---|---|---|---|
${consistencia.join('\n')}
${errores.length ? `\n## Errores del proveedor\n\n${errores.join('\n')}\n` : ''}`
}

function revisionCiega(resultados) {
  const clave = {}
  const bloques = resultados
    .filter((r) => !r.fallo)
    .map((r) => ({ r, orden: Math.random() }))
    .sort((a, b) => a.orden - b.orden)
    .map(({ r }, i) => {
      const codigo = `M${i + 1}`
      clave[codigo] = { caso: r.caso, config: r.config, repeticion: r.repeticion }
      const datos = construirPeticion(CASOS.find((c) => c.id === r.caso).contexto).datos
      return `## ${codigo} · caso ${r.caso}\n\nDatos enviados:\n\n\`\`\`json\n${JSON.stringify(JSON.parse(datos), null, 2)}\n\`\`\`\n\nRespuesta:\n\n\`\`\`\n${r.texto}\n\`\`\`\n\n- Hechos inventados (cuáles): \n- Omisiones importantes: \n- Calidad (1-5): \n`
    })
  return { revision: `# Revisión a ciegas\n\nNo abras clave-ciega.json hasta terminar.\n\n${bloques.join('\n')}`, clave }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const argumentos = leerArgumentos(process.argv.slice(2))
    const { carpeta } = await ejecutar({
      ...argumentos,
      apiKey: (process.env[variableDeClave(argumentos.config)] ?? '').trim(),
    })
    console.log(`\nResultados en ${carpeta}`)
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}

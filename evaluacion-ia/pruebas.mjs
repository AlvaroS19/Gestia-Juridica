// Comprobaciones sin clave ni red: node --test evaluacion-ia/pruebas.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { CASOS } from './casos.mjs'
import { construirPeticion } from './prompt.mjs'
import { evaluar } from './evaluar.mjs'
import { instruccionConFormato } from './proveedores/openrouter.mjs'
import { CONFIGURACIONES, ejecutar, leerArgumentos, variableDeClave } from './ejecutar.mjs'
import { evaluarSuficienciaContexto } from '../supabase/functions/_shared/analisisExpediente.ts'

const CLAVE = 'CLAVE-DE-PRUEBA-NO-REAL'
const salida = (cambios = {}) => ({
  resumen: 'Expediente ficticio.', fechasImportantes: [], proximasActuacionesSugeridas: [],
  informacionFaltante: [], ...cambios,
})
const respuestaFalsa = (texto) =>
  new Response(JSON.stringify({
    candidates: [{ finishReason: 'STOP', content: { parts: [{ text: texto }] } }],
    usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5, thoughtsTokenCount: 2, totalTokenCount: 17 },
  }))

async function conCarpeta(fn) {
  const directorio = await mkdtemp(path.join(tmpdir(), 'evaluacion-ia-'))
  try {
    return await fn(directorio)
  } finally {
    await rm(directorio, { recursive: true, force: true })
  }
}

test('los tres casos superan el filtro de Gestia y no envían NIF, correo ni teléfono', () => {
  assert.equal(CASOS.length, 3)
  for (const caso of CASOS) {
    assert.equal(evaluarSuficienciaContexto(caso.contexto).suficiente, true)
    const { datos } = construirPeticion(caso.contexto)
    assert.doesNotMatch(datos, /00000000T|example\.invalid|000000000/)
  }
})

test('hace 6 llamadas con la configuración esperada y no guarda la clave', () =>
  conCarpeta(async (directorio) => {
    const llamadas = []
    const { carpeta, resultados } = await ejecutar({
      apiKey: CLAVE, directorio, registrar: () => {},
      fetch: async (url, opciones) => {
        llamadas.push({ url, opciones })
        return respuestaFalsa(JSON.stringify(salida()))
      },
    })
    assert.equal(llamadas.length, 6)
    for (const config of CONFIGURACIONES.filter((c) => !c.soloSiSePide)) {
      const propias = llamadas.filter((l) => l.url.includes(`/${config.modelo}:generateContent`))
      assert.equal(propias.length, 3)
      for (const { url, opciones } of propias) {
        const cuerpo = JSON.parse(opciones.body)
        assert.equal(cuerpo.generationConfig.thinkingConfig.thinkingLevel, config.nivelRazonamiento)
        assert.ok(cuerpo.generationConfig.responseJsonSchema)
        assert.equal(opciones.headers['x-goog-api-key'], CLAVE)
        assert.equal(url.includes(CLAVE) || opciones.body.includes(CLAVE), false)
        assert.equal(opciones.redirect, 'error')
      }
    }
    assert.equal(resultados.every((r) => r.evaluacion.aceptadoPorGestia && r.tokens.razonamiento === 2), true)
    const archivos = await readdir(carpeta)
    assert.equal(archivos.length, 4)
    for (const archivo of archivos) {
      assert.equal((await readFile(path.join(carpeta, archivo), 'utf8')).includes(CLAVE), false)
    }
  }))

test('--config y --repeticiones=3 hacen 9 llamadas solo a Flash-Lite, sin reintentos', () =>
  conCarpeta(async (directorio) => {
    const argumentos = leerArgumentos(['--config=flash-lite-3.5-minimal', '--repeticiones=3'])
    const urls = []
    const opciones = {
      ...argumentos, apiKey: CLAVE, directorio, registrar: () => {},
      fetch: async (url) => {
        urls.push(url)
        return urls.length === 1
          ? new Response(`error con ${CLAVE}`, { status: 503 })
          : respuestaFalsa(JSON.stringify(salida()))
      },
    }
    const primera = await ejecutar(opciones)
    assert.equal(urls.length, 9)
    assert.equal(urls.every((url) => url.endsWith('/models/gemini-3.5-flash-lite:generateContent')), true)
    for (const caso of CASOS) {
      const propios = primera.resultados.filter((r) => r.caso === caso.id)
      assert.deepEqual(propios.map((r) => r.repeticion), [1, 2, 3])
    }
    const informe = await readFile(path.join(primera.carpeta, 'informe.md'), 'utf8')
    assert.match(informe, /flash-lite-3\.5-minimal \| 9 \| 1 \|/)
    assert.doesNotMatch(informe, /flash-3\.8-low/)
    for (const archivo of await readdir(primera.carpeta)) {
      assert.equal((await readFile(path.join(primera.carpeta, archivo), 'utf8')).includes(CLAVE), false)
    }
    await new Promise((resolver) => setTimeout(resolver, 5))
    const segunda = await ejecutar(opciones)
    assert.notEqual(segunda.carpeta, primera.carpeta)
  }))

test('rechaza argumentos o configuraciones desconocidas sin llamar a nadie', async () => {
  for (const malos of [
    ['--confg=flash-lite-3.5-minimal'],
    ['--config', 'flash-lite-3.5-minimal'],
    ['--config=flash-lite-3.5-minimal', '--config=flash-3.8-low'],
  ]) {
    assert.throws(() => leerArgumentos(malos), /no válido o repetido/)
  }
  const fetch = async () => assert.fail('no debe llamar')
  for (const config of ['', 'mistral-small-4', 'flash-lite']) {
    await assert.rejects(ejecutar({ apiKey: CLAVE, config, fetch }), /--config desconocida/)
  }
})

const MISTRAL = 'mistral-small-4-eu-minimal'
const respuestaMistral = (contenido, motivo = 'stop') =>
  new Response(JSON.stringify({
    id: 'cmpl-ficticio',
    choices: [{ index: 0, finish_reason: motivo, message: { role: 'assistant', content: contenido } }],
    usage: { prompt_tokens: 11, completion_tokens: 7, total_tokens: 18 },
  }))

test('Mistral: 9 llamadas solo al endpoint europeo, con la petición esperada', () =>
  conCarpeta(async (directorio) => {
    const llamadas = []
    const { carpeta, resultados } = await ejecutar({
      ...leerArgumentos([`--config=${MISTRAL}`, '--repeticiones=3']),
      apiKey: CLAVE, directorio, registrar: () => {},
      fetch: async (url, opciones) => {
        llamadas.push({ url, opciones })
        return respuestaMistral(JSON.stringify(salida()))
      },
    })
    assert.equal(llamadas.length, 9)
    for (const { url, opciones } of llamadas) {
      assert.equal(url, 'https://api.eu.mistral.ai/v1/chat/completions')
      assert.equal(opciones.headers.Authorization, `Bearer ${CLAVE}`)
      assert.equal(opciones.redirect, 'error')
      assert.equal(opciones.body.includes(CLAVE), false)
      const cuerpo = JSON.parse(opciones.body)
      assert.equal(cuerpo.model, 'mistral-small-2603')
      assert.equal(cuerpo.reasoning_effort, 'none')
      assert.equal(cuerpo.response_format.type, 'json_schema')
      assert.equal(cuerpo.response_format.json_schema.strict, true)
    }
    // Mismo prompt, datos y esquema que recibe Gemini.
    for (const caso of CASOS) {
      const esperada = construirPeticion(caso.contexto)
      const cuerpo = llamadas.map((l) => JSON.parse(l.opciones.body))
        .find((c) => c.messages[1].content === esperada.datos)
      assert.equal(cuerpo.messages[0].content, esperada.instruccion)
      assert.deepEqual(cuerpo.response_format.json_schema.schema, esperada.esquema)
    }
    for (const r of resultados) {
      assert.equal(r.motivoFin, 'STOP')
      assert.equal(r.evaluacion.jsonValido && r.evaluacion.aceptadoPorGestia, true)
      assert.deepEqual(r.tokens, { entrada: 11, salida: 7, razonamiento: null, total: 18 })
    }
    for (const archivo of await readdir(carpeta)) {
      assert.equal((await readFile(path.join(carpeta, archivo), 'utf8')).includes(CLAVE), false)
    }
  }))

test('Mistral: errores HTTP sin reintentos ni clave; respuestas anómalas', () =>
  conCarpeta(async (directorio) => {
    const respuestas = [
      ...[401, 402, 422, 429, 503].map((status) => new Response(`error ${CLAVE}`, { status })),
      respuestaMistral('{"resumen":', 'length'),
      respuestaMistral([{ type: 'thinking', thinking: [] }, { type: 'text', text: JSON.stringify(salida()) }]),
      respuestaMistral(JSON.stringify(salida()), 'otro'),
      respuestaMistral(JSON.stringify(salida({ informacionFaltante: ['Reclamar 900 euros.'] }))),
    ]
    let n = 0
    const { resultados } = await ejecutar({
      config: MISTRAL, repeticiones: 3, apiKey: CLAVE, directorio, registrar: () => {},
      fetch: async () => respuestas[n++],
    })
    assert.equal(n, 9)
    assert.deepEqual(resultados.slice(0, 5).map((r) => r.fallo),
      ['http_401', 'http_402', 'http_422', 'http_429', 'http_503'])
    assert.equal(resultados[5].motivoFin, 'MAX_TOKENS')
    assert.equal(resultados[5].evaluacion.jsonValido, false)
    assert.equal(resultados[6].evaluacion.aceptadoPorGestia, true)
    assert.equal(resultados[7].evaluacion.aceptadoPorGestia, false)
    assert.deepEqual(resultados[8].evaluacion.cifrasNoPresentes, ['900'])
    assert.equal(JSON.stringify(resultados).includes(CLAVE), false)
  }))

test('cada proveedor usa su propia variable y Mistral solo se ejecuta si se pide', async () => {
  assert.equal(variableDeClave(undefined), 'GEMINI_API_KEY')
  assert.equal(variableDeClave('flash-lite-3.5-minimal'), 'GEMINI_API_KEY')
  assert.equal(variableDeClave(MISTRAL), 'MISTRAL_API_KEY')
  const fetch = async () => assert.fail('no debe llamar')
  await assert.rejects(ejecutar({ config: MISTRAL, apiKey: '', fetch }), /MISTRAL_API_KEY/)
})

const GEMMA = 'gemma-4-openrouter-free'
const respuestaOpenRouter = (contenido, extra = {}) =>
  new Response(JSON.stringify({
    id: 'gen-ficticio',
    choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: contenido }, ...extra }],
    usage: { prompt_tokens: 20, completion_tokens: 9, total_tokens: 29,
      completion_tokens_details: { reasoning_tokens: 2 } },
  }))

test('OpenRouter: 9 llamadas a Gemma gratuito con la petición esperada', () =>
  conCarpeta(async (directorio) => {
    const llamadas = []
    const { carpeta, resultados } = await ejecutar({
      ...leerArgumentos([`--config=${GEMMA}`, '--repeticiones=3']),
      apiKey: CLAVE, directorio, registrar: () => {},
      fetch: async (url, opciones) => {
        llamadas.push({ url, opciones })
        return respuestaOpenRouter(JSON.stringify(salida()))
      },
    })
    assert.equal(llamadas.length, 9)
    const peticiones = CASOS.map((caso) => construirPeticion(caso.contexto))
    for (const { url, opciones } of llamadas) {
      assert.equal(url, 'https://openrouter.ai/api/v1/chat/completions')
      assert.deepEqual(opciones.headers,
        { 'Content-Type': 'application/json', Authorization: `Bearer ${CLAVE}` })
      assert.equal(opciones.redirect, 'error')
      assert.equal(opciones.body.includes(CLAVE), false)
      const cuerpo = JSON.parse(opciones.body)
      assert.equal(cuerpo.model, 'google/gemma-4-26b-a4b-it:free')
      assert.deepEqual(cuerpo.response_format, { type: 'json_object' })
      assert.deepEqual(cuerpo.reasoning, { effort: 'none' })
      const esperada = peticiones.find((p) => p.datos === cuerpo.messages[1].content)
      assert.equal(cuerpo.messages[0].content, instruccionConFormato(esperada))
      assert.equal(cuerpo.messages[0].content.startsWith(esperada.instruccion), true)
      assert.equal(cuerpo.messages[0].content.includes(JSON.stringify(esperada.esquema)), true)
    }
    for (const r of resultados) {
      assert.equal(r.evaluacion.aceptadoPorGestia, true)
      assert.deepEqual(r.tokens, { entrada: 20, salida: 7, razonamiento: 2, total: 29 })
    }
    for (const archivo of await readdir(carpeta)) {
      assert.equal((await readFile(path.join(carpeta, archivo), 'utf8')).includes(CLAVE), false)
    }
  }))

test('OpenRouter: errores HTTP y dentro de un 200, JSON ajeno al esquema, sin reintentos', () =>
  conCarpeta(async (directorio) => {
    const respuestas = [
      ...[401, 402, 429, 503].map((status) => new Response(`error ${CLAVE}`, { status })),
      new Response(JSON.stringify({ error: { code: 429, message: `límite ${CLAVE}` } })),
      respuestaOpenRouter('', { finish_reason: 'error' }),
      respuestaOpenRouter('{"otra":"forma"}'),
      respuestaOpenRouter('```json\n{}\n```'),
      respuestaOpenRouter(JSON.stringify(salida())),
    ]
    let n = 0
    const { resultados } = await ejecutar({
      config: GEMMA, repeticiones: 3, apiKey: CLAVE, directorio, registrar: () => {},
      fetch: async () => respuestas[n++],
    })
    assert.equal(n, 9)
    assert.deepEqual(resultados.slice(0, 6).map((r) => r.fallo),
      ['http_401', 'http_402', 'http_429', 'http_503', 'http_429', 'http_502'])
    assert.equal(resultados[6].evaluacion.jsonValido, true)
    assert.equal(resultados[6].evaluacion.aceptadoPorGestia, false)
    assert.equal(resultados[7].evaluacion.jsonValido, false)
    assert.equal(resultados[8].evaluacion.aceptadoPorGestia, true)
    assert.equal(JSON.stringify(resultados).includes(CLAVE), false)
  }))

test('OpenRouter usa su propia clave y solo se ejecuta si se pide', async () => {
  assert.equal(variableDeClave(GEMMA), 'OPENROUTER_API_KEY')
  assert.equal(CONFIGURACIONES.find((c) => c.id === GEMMA).soloSiSePide, true)
  const fetch = async () => assert.fail('no debe llamar')
  await assert.rejects(ejecutar({ config: GEMMA, apiKey: '', fetch }), /OPENROUTER_API_KEY/)
})

const GROQ = 'groq-gpt-oss-20b-low'
const respuestaGroq = (contenido, motivo = 'stop') =>
  new Response(JSON.stringify({
    id: 'chatcmpl-ficticio',
    choices: [{ finish_reason: motivo, message: { role: 'assistant', content: contenido } }],
    usage: { prompt_tokens: 30, completion_tokens: 12, total_tokens: 42,
      completion_tokens_details: { reasoning_tokens: 4 } },
  }))

test('Groq: 9 llamadas con esquema estricto y pausa entre ellas', () =>
  conCarpeta(async (directorio) => {
    const llamadas = []
    const esperas = []
    const { carpeta, resultados } = await ejecutar({
      ...leerArgumentos([`--config=${GROQ}`, '--repeticiones=3', '--pausa=30']),
      apiKey: CLAVE, directorio, registrar: () => {},
      esperar: async (ms) => esperas.push(ms),
      fetch: async (url, opciones) => {
        llamadas.push({ url, opciones })
        return respuestaGroq(JSON.stringify(salida()))
      },
    })
    assert.equal(llamadas.length, 9)
    assert.deepEqual(esperas, Array(8).fill(30_000))
    const peticiones = CASOS.map((caso) => construirPeticion(caso.contexto))
    for (const { url, opciones } of llamadas) {
      assert.equal(url, 'https://api.groq.com/openai/v1/chat/completions')
      assert.equal(opciones.headers.Authorization, `Bearer ${CLAVE}`)
      assert.equal(opciones.redirect, 'error')
      assert.equal(opciones.body.includes(CLAVE), false)
      const cuerpo = JSON.parse(opciones.body)
      assert.equal(cuerpo.model, 'openai/gpt-oss-20b')
      assert.equal(cuerpo.reasoning_effort, 'low')
      const esperada = peticiones.find((p) => p.datos === cuerpo.messages[1].content)
      assert.equal(cuerpo.messages[0].content, esperada.instruccion)
      assert.deepEqual(cuerpo.response_format, {
        type: 'json_schema',
        json_schema: { name: 'analisis_expediente', strict: true, schema: esperada.esquema },
      })
    }
    for (const r of resultados) {
      assert.equal(r.evaluacion.aceptadoPorGestia, true)
      assert.deepEqual(r.tokens, { entrada: 30, salida: 8, razonamiento: 4, total: 42 })
    }
    for (const archivo of await readdir(carpeta)) {
      assert.equal((await readFile(path.join(carpeta, archivo), 'utf8')).includes(CLAVE), false)
    }
  }))

test('el esquema cumple los requisitos estrictos documentados', () => {
  const revisar = (nodo) => {
    if (nodo.type === 'object') {
      assert.equal(nodo.additionalProperties, false)
      assert.deepEqual(nodo.required, Object.keys(nodo.properties))
      Object.values(nodo.properties).forEach(revisar)
    }
    if (nodo.type === 'array') revisar(nodo.items)
  }
  revisar(construirPeticion(CASOS[0].contexto).esquema)
})

test('Groq: errores HTTP sin reintentos ni clave', () =>
  conCarpeta(async (directorio) => {
    const estados = [400, 401, 413, 429, 503]
    let n = 0
    const { resultados } = await ejecutar({
      config: GROQ, repeticiones: 3, apiKey: CLAVE, directorio, registrar: () => {},
      fetch: async () => {
        const estado = estados[n++]
        return estado ? new Response(`error ${CLAVE}`, { status: estado }) : respuestaGroq('{', 'length')
      },
    })
    assert.equal(n, 9)
    assert.deepEqual(resultados.slice(0, 5).map((r) => r.fallo), estados.map((e) => `http_${e}`))
    assert.equal(resultados[5].motivoFin, 'MAX_TOKENS')
    assert.equal(resultados[5].evaluacion.jsonValido, false)
    assert.equal(JSON.stringify(resultados).includes(CLAVE), false)
  }))

test('Groq usa su propia clave, solo se ejecuta si se pide y valida la pausa', async () => {
  assert.equal(variableDeClave(GROQ), 'GROQ_API_KEY')
  assert.equal(CONFIGURACIONES.find((c) => c.id === GROQ).soloSiSePide, true)
  const fetch = async () => assert.fail('no debe llamar')
  await assert.rejects(ejecutar({ config: GROQ, apiKey: '', fetch }), /GROQ_API_KEY/)
  for (const pausa of ['', 'abc', '-1', '999']) {
    await assert.rejects(
      ejecutar({ ...leerArgumentos([`--pausa=${pausa}`]), apiKey: CLAVE, fetch }), /--pausa/)
  }
})

test('registra errores HTTP y de red sin reintentar ni exponer la clave', () =>
  conCarpeta(async (directorio) => {
    let n = 0
    const { resultados } = await ejecutar({
      apiKey: CLAVE, directorio, registrar: () => {},
      fetch: async () => {
        n += 1
        if (n === 1) throw new TypeError('fallo')
        return new Response(`error con ${CLAVE}`, { status: 503 })
      },
    })
    assert.equal(n, 6)
    assert.equal(resultados.filter((r) => r.fallo === 'http_503').length, 5)
    assert.equal(resultados.filter((r) => r.fallo === 'red_o_respuesta_ilegible').length, 1)
    assert.equal(JSON.stringify(resultados).includes(CLAVE), false)
  }))

test('sin clave o con demasiadas repeticiones no llama a nadie', async () => {
  const fetch = async () => assert.fail('no debe llamar')
  await assert.rejects(ejecutar({ apiKey: '', fetch }), /GEMINI_API_KEY/)
  await assert.rejects(ejecutar({ apiKey: CLAVE, repeticiones: 10, fetch }), /1, 2 o 3/)
})

test('detecta fechas, cifras, importes inventados y JSON no válido', () => {
  const caso = CASOS[0]
  const { datos } = construirPeticion(caso.contexto)
  const mala = evaluar(caso, datos, {
    texto: JSON.stringify(salida({ informacionFaltante: ['Reclamar 1.500 euros antes del 2026-12-31.'] })),
    motivoFin: 'STOP',
  })
  assert.deepEqual(mala.fechasInventadas, ['2026-12-31'])
  assert.deepEqual(mala.cifrasNoPresentes, ['1.500'])
  assert.deepEqual(mala.alertas, ['importe no facilitado'])
  assert.equal(mala.aceptadoPorGestia, false)
  const rota = evaluar(caso, datos, { texto: '{"resumen":', motivoFin: 'MAX_TOKENS' })
  assert.equal(rota.jsonValido, false)
  assert.equal(rota.aceptadoPorGestia, false)
})

test('el código no importa Supabase ni la función de producción', async () => {
  const raiz = path.dirname(fileURLToPath(import.meta.url))
  for (const archivo of ['anomalias.mjs', 'contenido.mjs', 'casos.mjs', 'prompt.mjs', 'evaluar.mjs', 'ejecutar.mjs', 'proveedores/gemini.mjs', 'proveedores/mistral.mjs', 'proveedores/openrouter.mjs', 'proveedores/groq.mjs']) {
    const codigo = await readFile(path.join(raiz, archivo), 'utf8')
    const importados = [...codigo.matchAll(/from '([^']+)'/g)].map((m) => m[1])
    for (const modulo of importados) {
      assert.match(modulo, /^(node:|\.\/|\.\.\/supabase\/functions\/_shared\/analisisExpediente\.ts$)/)
    }
    assert.doesNotMatch(codigo, /createClient|['"`/]\.env|loadEnvFile|dotenv/)
  }
})

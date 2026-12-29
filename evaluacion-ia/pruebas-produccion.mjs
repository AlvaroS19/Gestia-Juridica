// Prompt, esquema, manejador y llamada de PRODUCCIÓN, sin clave ni red.
import test from 'node:test'
import assert from 'node:assert/strict'
import { CASOS } from './casos.mjs'
import {
  ESQUEMA_SALIDA,
  INSTRUCCION_SISTEMA,
  construirDatosIA,
  construirSolicitudIA,
} from '../supabase/functions/_shared/analisisGroq.ts'
import { crearManejadorAnalisisExpediente } from '../supabase/functions/analizar-expediente/handler.ts'
import { llamarGroq } from '../supabase/functions/analizar-expediente/groq.ts'
import { separarPorFecha } from '../src/utils/actuaciones.ts'

const [SENCILLO, ACTUACIONES, CONTRADICTORIO] = CASOS
const AHORA = new Date('2026-12-29T12:00:00.000Z')
const salida = (cambios = {}) =>
  JSON.stringify({ resumen: 'Constan actuaciones registradas.', datosUtiles: [], ...cambios })
const respuestaGroq = (contenido, cambios = {}) =>
  new Response(JSON.stringify({
    choices: [{ finish_reason: 'stop', message: { content: contenido }, ...cambios }],
  }))

/** Recorre manejador y llamada reales; solo se simulan Supabase y la red. */
async function analizar(caso, fetchFalso, plazoMs) {
  const info = console.info
  console.info = () => {}
  try {
    const manejador = crearManejadorAnalisisExpediente({
      autenticar: async () => ({ id: 'usuario-ficticio' }),
      cargarContexto: async () => ({ ok: true, contexto: caso.contexto }),
      llamarModelo: (solicitud) =>
        llamarGroq(solicitud, { apiKey: 'falsa', fetch: fetchFalso, plazoMs }),
      ahora: () => AHORA,
    })
    const respuesta = await manejador(new Request('http://localhost/analizar-expediente', {
      method: 'POST',
      headers: { Authorization: 'Bearer token-ficticio' },
      body: JSON.stringify({ expedienteId: '11111111-1111-4111-8111-111111111111' }),
    }))
    return { status: respuesta.status, cuerpo: await respuesta.json() }
  } finally {
    console.info = info
  }
}
const conSalida = (caso, cambios) => analizar(caso, async () => respuestaGroq(salida(cambios)))

test('producción: petición con el prompt y el esquema actuales', async () => {
  let cuerpo
  await analizar(ACTUACIONES, async (_url, { body }) => {
    cuerpo = JSON.parse(body)
    return respuestaGroq(salida())
  })
  assert.equal(cuerpo.messages[0].content, INSTRUCCION_SISTEMA)
  assert.deepEqual(cuerpo.response_format.json_schema.schema, ESQUEMA_SALIDA)
  assert.deepEqual(Object.keys(ESQUEMA_SALIDA.properties), ['resumen', 'datosUtiles'])
  const datos = JSON.parse(cuerpo.messages[1].content)
  assert.deepEqual(datos.actuaciones.map((a) => a.momento),
    ['pasada', 'pasada', 'pasada', 'pasada', 'futura'])
  assert.doesNotMatch(cuerpo.messages[1].content, /00000000T|ficticio@example/)
  assert.ok(construirSolicitudIA(SENCILLO.contexto, AHORA).ok)
})

test('producción: la información inventada no se presenta como carencia ni requisito', async () => {
  const { cuerpo } = await conSalida(ACTUACIONES, { datosUtiles: [
    'Fecha de vencimiento de la demanda', 'Plazo para recurrir', 'Poder notarial obligatorio',
  ] })
  assert.deepEqual(cuerpo.informacionFaltante, [])
  const util = await conSalida(ACTUACIONES, { datosUtiles: [
    'No consta número de expediente del juzgado.', 'Identificación del demandante',
    'Falta importe reclamado', 'Cuarto dato',
  ] })
  assert.deepEqual(util.cuerpo.informacionFaltante, [
    'Podría ser útil: número de expediente del juzgado.',
    'Podría ser útil: identificación del demandante.',
    'Podría ser útil: importe reclamado.',
  ])
})

test('producción: las actuaciones futuras no se presentan como realizadas', async () => {
  const { cuerpo } = await conSalida(ACTUACIONES)
  assert.ok(cuerpo.fechasImportantes.some(
    (f) => f.fecha === '2027-02-16' && /prevista/.test(f.descripcion)))
  const { pasadas, futuras } = separarPorFecha(cuerpo.actuacionesRealizadas, AHORA)
  assert.equal(pasadas.length, 4)
  assert.deepEqual(futuras.map((a) => a.titulo), ['Juicio señalado'])
  assert.deepEqual(
    construirDatosIA(ACTUACIONES.contexto, AHORA).actuaciones.map((a) => a.momento === 'futura'),
    cuerpo.actuacionesRealizadas.map((a) => futuras.includes(a)))

  for (const resumen of [
    'El juicio se celebró el 2027-02-16.',
    'El 16/02/2027 tuvo lugar la vista.',
    'El juicio se señaló el 2027\u201102\u201116.',
  ]) {
    const r = await conSalida(ACTUACIONES, { resumen })
    assert.equal(r.status, 200)
    assert.match(r.cuerpo.resumen, /fecha pasada: 4; con fecha futura: 1/, resumen)
    assert.match(r.cuerpo.advertencias[0], /sustituido/)
  }
  const correcto = 'Se presentó demanda el 2026-03-30 y el juicio está señalado para el 2027-02-16.'
  assert.equal((await conSalida(ACTUACIONES, { resumen: correcto })).cuerpo.resumen, correcto)
  const vista = { ...SENCILLO, contexto: { ...SENCILLO.contexto, actuaciones: [{
    id: 'v', titulo: 'Vista', tipo: 'vista', inicio: '2027-01-10T09:00:00.000Z',
    todoElDia: false, lugar: '', descripcion: '',
  }] } }
  const [sugerencia] = (await conSalida(vista)).cuerpo.proximasActuacionesSugeridas
  assert.match(sugerencia.sugerencia, /sigue prevista para el 2027-01-10/)
})

test('producción: las anomalías aparecen una sola vez', async () => {
  const { cuerpo } = await conSalida(CONTRADICTORIO, { datosUtiles: [
    'Contradicción entre las fechas de la vista', 'Fecha correcta: 2026-11-12 o 2026-11-20',
  ] })
  assert.equal(cuerpo.advertencias.length, 2)
  assert.deepEqual(cuerpo.informacionFaltante, [])
  assert.doesNotMatch(JSON.stringify(cuerpo.proximasActuacionesSugeridas), /Vista señalada|Reunión de seguimiento/)
})

test('producción: JSON incorrecto, vacío o incompleto', async () => {
  for (const contenido of [
    'no es json', '', 'null', '[]', '{}', '{"resumen":"a"', salida({ resumen: '   ' }),
    JSON.stringify({ resumen: 'Sin lista.' }), JSON.stringify({ datosUtiles: [] }),
    salida({ datosUtiles: 'texto' }), salida({ extra: true }),
  ]) {
    const r = await analizar(SENCILLO, async () => respuestaGroq(contenido))
    assert.equal(r.status, 502, contenido)
    assert.equal(r.cuerpo.error.codigo, 'RESPUESTA_INVALIDA')
  }
  for (const falso of [
    async () => new Response(''),
    async () => new Response('{"choices":[]}'),
    async () => respuestaGroq(salida(), { finish_reason: 'length' }),
  ]) {
    assert.equal((await analizar(SENCILLO, falso)).status, 502)
  }
})

test('producción: errores HTTP y timeout', async () => {
  for (const [estadoGroq, estado] of [
    [400, 502], [401, 503], [404, 503], [413, 413], [429, 429], [500, 502], [503, 502],
  ]) {
    const r = await analizar(SENCILLO, async () => new Response('DETALLE-PRIVADO', { status: estadoGroq }))
    assert.equal(r.status, estado, String(estadoGroq))
    assert.doesNotMatch(JSON.stringify(r.cuerpo), /DETALLE-PRIVADO/)
  }
  const vivo = setTimeout(() => {}, 2000)
  const lento = await analizar(SENCILLO, (_url, { signal }) => new Promise((_, rechazar) => {
    signal.addEventListener('abort', () => rechazar(signal.reason))
  }), 20)
  clearTimeout(vivo)
  assert.equal(lento.status, 504)
})

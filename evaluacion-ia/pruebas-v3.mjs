// Sin clave ni red. Los textos "malos" reproducen respuestas reales de Groq con el prompt v2.
import test from 'node:test'
import assert from 'node:assert/strict'
import { CASOS } from './casos.mjs'
import { construirPeticion, INSTRUCCION, VERSION_PROMPT } from './prompt.mjs'
import { medirConsistencia, revisarContenido } from './contenido.mjs'
import { revisarV3 } from './revisar-v3.mjs'

const [SENCILLO, ACTUACIONES, CONTRADICTORIO] = CASOS
const datos = (caso) => JSON.parse(construirPeticion(caso.contexto).datos)
/** La respuesta que daría un modelo que obedece: copia las listas preparadas. */
const obediente = (caso, cambios = {}) => {
  const d = datos(caso)
  return {
    resumen: 'Constan actuaciones registradas en el expediente.',
    fechasImportantes: d.fechasDelExpediente,
    proximasActuacionesSugeridas: d.comprobacionesSugeridas,
    informacionFaltante: d.comprobacionesAutomaticas,
    ...cambios,
  }
}
const limpio = (hallazgos) => Object.values(hallazgos).every((v) => v.length === 0)

test('una respuesta que copia las listas no genera hallazgos en ningún caso', () => {
  assert.equal(VERSION_PROMPT, 'v3')
  for (const caso of CASOS) {
    const r = obediente(caso)
    assert.deepEqual(revisarV3(caso.contexto, r), {
      comoObligacion: [], daPorCelebrada: [], decideElError: [],
      fechasOmitidas: [], sugerenciasAjenas: [], sugerenciasOmitidas: [],
    }, caso.id)
    assert.equal(limpio(revisarContenido(caso.contexto, r)), true, caso.id)
  }
})

test('una anotación ambigua no se convierte en obligación judicial', () => {
  const [unica, ...resto] = datos(ACTUACIONES).comprobacionesSugeridas
  assert.equal(resto.length, 0)
  assert.match(unica.sugerencia, /Aclarar el origen y la naturaleza.*"Aportar nóminas y testigos\."/)
  assert.match(INSTRUCCION, /No consta quién la escribió/)
  for (const resumen of [
    'El juzgado requiere aportar nóminas y testigos.',
    'Preparar las nóminas y los testigos requeridos para el juicio.',
    'Se señaló juicio, con solicitud de aportar nóminas y testigos.',
  ]) {
    assert.equal(revisarV3(ACTUACIONES.contexto, obediente(ACTUACIONES, { resumen })).comoObligacion.length, 1, resumen)
  }
  const negada = obediente(ACTUACIONES, { resumen: 'No consta que sea un requerimiento del juzgado.' })
  assert.deepEqual(revisarV3(ACTUACIONES.contexto, negada).comoObligacion, [])
})

test('una vista señalada no se da por celebrada', () => {
  assert.match(INSTRUCCION, /no demuestra que la vista se celebrara/)
  const mala = obediente(CONTRADICTORIO, {
    proximasActuacionesSugeridas: [
      { sugerencia: 'Verificar que la vista señalada se celebró el 20/11/2026, según la descripción.', motivo: '', prioridad: 'alta' },
    ],
  })
  assert.equal(revisarV3(CONTRADICTORIO.contexto, mala).daPorCelebrada.length, 1)
  const pregunta = obediente(CONTRADICTORIO, { resumen: 'Comprobar si la vista se celebró.' })
  assert.deepEqual(revisarV3(CONTRADICTORIO.contexto, pregunta).daPorCelebrada, [])
})

test('una reunión anterior a la apertura se señala sin decidir qué fecha está mal', () => {
  const primera = datos(CONTRADICTORIO).comprobacionesSugeridas[0]
  assert.match(primera.sugerencia, /Reunión de seguimiento.*2026-02-10.*2026-04-15/)
  assert.match(primera.motivo, /no consta qué dato debe revisarse/)
  const mala = obediente(CONTRADICTORIO, {
    resumen: 'Verificar que la reunión se haya registrado y su fecha sea posterior a la apertura.',
  })
  assert.equal(revisarV3(CONTRADICTORIO.contexto, mala).decideElError.length, 1)
})

test('las fechas citadas en anotaciones se conservan con su origen', () => {
  const carta = datos(ACTUACIONES).fechasDelExpediente.find((f) => f.fecha === '2026-02-27')
  assert.equal(carta.origen, 'Mencionada en la descripción de «Reunión inicial»')
  assert.ok(datos(CONTRADICTORIO).fechasDelExpediente.some(
    (f) => f.fecha === '2026-11-20' && /descripción/.test(f.origen)))
  assert.equal(datos(ACTUACIONES).fechasDelExpediente.length, 7)
  const sinCarta = obediente(ACTUACIONES, {
    fechasImportantes: datos(ACTUACIONES).fechasDelExpediente.filter((f) => f.fecha !== '2026-02-27'),
  })
  assert.match(revisarV3(ACTUACIONES.contexto, sinCarta).fechasOmitidas[0], /2026-02-27/)
})

test('sin fundamento no hay sugerencias, y la preparación es idéntica en cada ejecución', () => {
  assert.deepEqual(datos(SENCILLO).comprobacionesSugeridas, [])
  for (const caso of CASOS) {
    assert.equal(construirPeticion(caso.contexto).datos, construirPeticion(caso.contexto).datos)
  }
  const inventada = obediente(SENCILLO, {
    proximasActuacionesSugeridas: [{ sugerencia: 'Verificar avales.', motivo: '', prioridad: 'media' }],
  })
  assert.deepEqual(revisarV3(SENCILLO.contexto, inventada).sugerenciasAjenas, ['Verificar avales.'])
})

test('consistencia de fechas y sugerencias entre repeticiones', () => {
  const buena = obediente(ACTUACIONES)
  const igual = medirConsistencia([buena, buena, buena])
  assert.equal(igual.mismasFechas && igual.mismasPrioridades, true)
  assert.equal(igual.similitudSugerencias, 1)
  const distinta = obediente(ACTUACIONES, {
    fechasImportantes: buena.fechasImportantes.slice(0, 3),
    proximasActuacionesSugeridas: [{ sugerencia: 'Comprobar testigos disponibles.', prioridad: 'alta' }],
  })
  const r = medirConsistencia([buena, buena, distinta])
  assert.equal(r.mismasFechas, false)
  assert.ok(r.similitudSugerencias < 0.6)
})

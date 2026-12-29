// Sin clave ni red: node --test evaluacion-ia/pruebas*.mjs
// Los textos "malos" reproducen respuestas reales de Groq con el prompt v1.
import test from 'node:test'
import assert from 'node:assert/strict'
import { CASOS } from './casos.mjs'
import { construirPeticion, ESQUEMA, INSTRUCCION } from './prompt.mjs'
import { medirConsistencia, revisarContenido } from './contenido.mjs'
import { evaluar } from './evaluar.mjs'

const [SENCILLO, ACTUACIONES, CONTRADICTORIO] = CASOS
const sug = (sugerencia, prioridad = 'media', motivo = 'Consta en el expediente.') =>
  ({ sugerencia, motivo, prioridad })
const respuesta = (cambios = {}) => ({
  resumen: 'Expediente en curso.', fechasImportantes: [], proximasActuacionesSugeridas: [],
  informacionFaltante: [], ...cambios,
})
const comprobaciones = (caso) => JSON.parse(construirPeticion(caso.contexto).datos).comprobacionesAutomaticas
const sinHallazgos = (hallazgos) => Object.values(hallazgos).every((v) => v.length === 0)

test('el código detecta las dos anomalías del caso contradictorio y ninguna en los otros', () => {
  assert.deepEqual(comprobaciones(SENCILLO), [])
  // La carta de despido anterior a la apertura está en una descripción: no es una anomalía.
  assert.deepEqual(comprobaciones(ACTUACIONES), [])
  const [apertura, vista, ...resto] = comprobaciones(CONTRADICTORIO)
  assert.equal(resto.length, 0)
  assert.match(apertura, /2026-02-10.*anterior a la apertura.*2026-04-15/)
  assert.match(vista, /2026-11-12.*menciona 2026-11-20/)
})

test('el prompt recoge las reglas y el esquema conserva la forma que usa la interfaz', () => {
  for (const regla of [/comprobacionesAutomaticas/, /caducidad, prescripción, preclusión/,
    /lista vacía/, /comprobacionesSugeridas/, /fechasDelExpediente/, /nunca como requerimiento/]) {
    assert.match(INSTRUCCION, regla)
  }
  assert.deepEqual(Object.keys(ESQUEMA.properties),
    ['resumen', 'fechasImportantes', 'proximasActuacionesSugeridas', 'informacionFaltante'])
  assert.deepEqual(Object.keys(ESQUEMA.properties.proximasActuacionesSugeridas.items.properties),
    ['sugerencia', 'motivo', 'prioridad'])
  assert.equal(construirPeticion(SENCILLO.contexto).temperatura, 0)
})

test('detecta actos procesales sin base y sugerencias que no son comprobaciones', () => {
  for (const mala of [
    'Redactar y presentar la demanda de reclamación de fianza ante el juzgado.',
    'Preparar la demanda de reclamación',
    'Considerar solicitar una nueva conciliación antes del juicio.',
    'Solicitar al juzgado la fecha de audiencia de conciliación.',
    'Verificar si el plazo ha sido cumplido o requiere prórroga.',
  ]) {
    const r = revisarContenido(SENCILLO.contexto, respuesta({ proximasActuacionesSugeridas: [sug(mala)] }))
    assert.equal(r.actosSinBase.length, 1, mala)
  }
  for (const buena of [
    'Verificar el estado de la demanda presentada.',
    'Preparar las nóminas y los testigos indicados.',
    'Confirmar qué consta tras el acto de conciliación.',
    'Preguntar al cliente qué respuesta ha dado el arrendador.',
  ]) {
    const r = revisarContenido(ACTUACIONES.contexto, respuesta({ proximasActuacionesSugeridas: [sug(buena)] }))
    assert.equal(sinHallazgos(r), true, buena)
  }
})

test('detecta datos presentes marcados como ausentes, sin señalar ausencias reales', () => {
  const malos = [
    'No consta la fecha de creación del expediente en el JSON.',
    'No consta la fecha de alta del cliente.',
    'No consta la identificación del responsable del expediente.',
    "No se indica la fecha de la reunión inicial en el campo 'inicio' de la actuación.",
  ]
  const r = revisarContenido(SENCILLO.contexto, respuesta({ informacionFaltante: malos }))
  assert.deepEqual(r.faltantesFalsos.sort(),
    ['fecha de alta', 'fecha de creación', 'fecha de la reunión', 'responsable'])
  const carta = revisarContenido(ACTUACIONES.contexto,
    respuesta({ informacionFaltante: ['No consta la fecha de la carta de despido.'] }))
  assert.deepEqual(carta.faltantesFalsos, ['fecha de la carta'])
  const reales = revisarContenido(SENCILLO.contexto, respuesta({ informacionFaltante: [
    'No consta el importe de la fianza.', 'No consta la identidad del arrendador.',
    'No consta respuesta del juzgado.',
  ] }))
  assert.deepEqual(reales.faltantesFalsos, [])
})

test('anomalías omitidas, origen de fechas, consecuencias jurídicas y prioridades', () => {
  const omite = revisarContenido(CONTRADICTORIO.contexto, respuesta({
    informacionFaltante: ['Contradicción: la vista tiene fecha 2026-11-12, pero la descripción indica 2026-11-20.'],
  }))
  assert.deepEqual(omite.anomaliasOmitidas, ['anterior_a_apertura'])
  const copia = revisarContenido(CONTRADICTORIO.contexto, respuesta({
    informacionFaltante: comprobaciones(CONTRADICTORIO),
    proximasActuacionesSugeridas: [sug('Aclarar cuál es la fecha correcta de la vista.', 'alta')],
  }))
  assert.equal(sinHallazgos(copia), true)

  const r = revisarContenido(CONTRADICTORIO.contexto, respuesta({
    resumen: 'El plazo podría haber caducado.',
    fechasImportantes: [{ fecha: '2026-11-20', descripcion: 'Vista', origen: 'actuaciones[1].inicio' }],
    proximasActuacionesSugeridas: [
      sug('Verificar el archivo.', 'baja'), sug('Preguntar al cliente por su estado.', 'alta'),
    ],
  }))
  assert.equal(r.consecuenciasJuridicas.length, 1)
  assert.deepEqual(r.origenConfuso, ['2026-11-20'])
  assert.equal(r.prioridadesArtificiales.length, 2)
  // En un caso sin anomalías, ninguna prioridad alta está justificada.
  const alta = revisarContenido(SENCILLO.contexto, respuesta({
    proximasActuacionesSugeridas: [sug('Confirmar la fecha de apertura.', 'alta')],
  }))
  assert.equal(alta.prioridadesArtificiales.length, 1)
})

test('mide la consistencia entre tres respuestas del caso sencillo', () => {
  const base = respuesta({
    fechasImportantes: [{ fecha: '2026-02-02' }, { fecha: '2026-02-04' }],
    proximasActuacionesSugeridas: [sug('Preguntar qué respuesta ha dado el arrendador.')],
  })
  assert.deepEqual(medirConsistencia([base, base, base]), {
    respuestas: 3, mismasFechas: true, mismasPrioridades: true,
    mismaInformacionFaltante: true, similitudSugerencias: 1,
  })
  const distinta = respuesta({
    fechasImportantes: [{ fecha: '2026-02-02' }],
    informacionFaltante: ['No consta el importe.'],
    proximasActuacionesSugeridas: [sug('Verificar avales adicionales.', 'alta')],
  })
  const r = medirConsistencia([base, base, distinta])
  assert.equal(r.mismasFechas || r.mismasPrioridades || r.mismaInformacionFaltante, false)
  assert.ok(r.similitudSugerencias < 0.5)
  assert.equal(medirConsistencia([base]), null)
})

test('la evaluación incluye la revisión de contenido y admite las comprobaciones copiadas', () => {
  const { datos } = construirPeticion(CONTRADICTORIO.contexto)
  const r = evaluar(CONTRADICTORIO, datos, {
    texto: JSON.stringify(respuesta({ informacionFaltante: comprobaciones(CONTRADICTORIO) })),
    motivoFin: 'STOP',
  })
  assert.equal(r.aceptadoPorGestia, true)
  assert.deepEqual(r.contenido.anomaliasOmitidas, [])
  assert.deepEqual(r.fechasInventadas, [])
})

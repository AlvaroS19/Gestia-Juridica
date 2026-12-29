// Prompt de PRUEBA. El de producción no se modifica.
import { construirContextoIA, fechasEnTexto } from '../supabase/functions/_shared/analisisExpediente.ts'
import { detectarAnomalias } from './anomalias.mjs'

export const VERSION_PROMPT = 'v3'

export const INSTRUCCION = `Eres un asistente de un despacho de España. Ordenas los datos de un expediente. No das asesoramiento jurídico ni decides estrategia.

HECHOS, ANOTACIONES Y OBLIGACIONES
1. Usa exclusivamente el JSON recibido. No inventes fechas, cantidades, partes, documentos, normas, resultados ni trámites.
2. Hecho: lo que dicen literalmente los campos y el título de una actuación. Di que "consta registrada"; no añadas que ocurrió, salió bien o se cumplió.
3. Anotación: el texto de "descripcion". No consta quién la escribió ni su naturaleza. Cítala entre comillas como anotación, nunca como requerimiento, obligación, petición del juzgado o hecho confirmado.
4. Una fecha señalada o registrada no demuestra que la vista se celebrara ni que un plazo se cumpliera.
5. No menciones caducidad, prescripción, preclusión ni otras consecuencias jurídicas que no consten.

LISTAS YA PREPARADAS POR EL SISTEMA
6. "fechasImportantes": copia todos los elementos de "fechasDelExpediente", en el mismo orden y sin cambiar su texto. No añadas ni quites ninguno.
7. "proximasActuacionesSugeridas": copia "comprobacionesSugeridas" tal cual. No añadas, quites ni reformules. Si está vacía, devuelve una lista vacía.
8. "informacionFaltante": copia primero cada elemento de "comprobacionesAutomaticas". Ante una anomalía no decidas qué dato es erróneo.
9. Después añade como máximo 3 datos ausentes imprescindibles para entender el asunto, tras buscarlos en todos los campos y anotaciones. No listes lugares ni descripciones vacíos. Ante la duda, no añadas ninguno.

FORMA
10. "resumen": español, máximo 80 palabras, solo hechos registrados y anotaciones citadas como tales. Sin recomendaciones ni carencias.`

/** Todas las fechas relevantes con su origen, calculadas para que no dependan del modelo. */
export function listarFechas({ expediente, actuaciones }) {
  const fechas = []
  const añadir = (fecha, descripcion, origen) => {
    if (fecha) fechas.push({ fecha, descripcion, origen })
  }
  añadir(expediente.fechaApertura, 'Apertura del expediente', 'Fecha de apertura del expediente')
  for (const { titulo, inicio, descripcion } of actuaciones) {
    añadir(inicio, `«${titulo}» (fecha registrada)`, `Fecha registrada de «${titulo}»`)
    for (const fecha of fechasEnTexto(descripcion)) {
      añadir(fecha, `Fecha citada en la anotación de «${titulo}»`, `Mencionada en la descripción de «${titulo}»`)
    }
  }
  return fechas
}

/** Solo hay sugerencias para anomalías, vistas y plazos registrados. */
export function listarComprobaciones(datos) {
  const anomalias = detectarAnomalias(datos)
  const deAnomalias = anomalias.map(({ tipo, titulo, fechas: [registrada, otra] }) =>
    tipo === 'anterior_a_apertura'
      ? {
          sugerencia: `Comprobar los datos de «${titulo}»: fecha registrada ${registrada} y apertura del expediente ${otra}.`,
          motivo: 'El orden de las fechas es anómalo y no consta qué dato debe revisarse.',
          prioridad: 'alta',
        }
      : {
          sugerencia: `Comprobar las dos fechas de «${titulo}»: ${registrada} (registrada) y ${otra} (en la anotación).`,
          motivo: 'No coinciden y no consta cuál es correcta.',
          prioridad: 'alta',
        })
  const conAnomalia = new Set(anomalias.map((a) => a.titulo))
  const deActuaciones = datos.actuaciones
    .filter((a) => (a.tipo === 'Vista' || a.tipo === 'Plazo') && !conAnomalia.has(a.titulo))
    .map(({ titulo, inicio, descripcion }) =>
      descripcion
        ? {
            sugerencia: `Aclarar el origen y la naturaleza de la anotación de «${titulo}»: "${descripcion}"`,
            motivo: 'No consta quién la escribió ni qué carácter tiene.',
            prioridad: 'media',
          }
        : {
            sugerencia: `Confirmar el estado de «${titulo}», con fecha registrada ${inicio}.`,
            motivo: 'Consta la fecha, pero no si se ha celebrado o cumplido.',
            prioridad: 'media',
          })
  return [...deAnomalias, ...deActuaciones].slice(0, 5)
}

const texto = { type: 'string' }
const objeto = (properties) => ({
  type: 'object', properties, required: Object.keys(properties), additionalProperties: false,
})
const lista = (items, maxItems) => ({ type: 'array', items, maxItems })

// Misma forma que consume la interfaz.
export const ESQUEMA = objeto({
  resumen: texto,
  fechasImportantes: lista(objeto({ fecha: { type: 'string', format: 'date' }, descripcion: texto, origen: texto }), 12),
  proximasActuacionesSugeridas: lista(
    objeto({ sugerencia: texto, motivo: texto, prioridad: { type: 'string', enum: ['alta', 'media', 'baja'] } }), 5),
  informacionFaltante: lista(texto, 8),
})

/** Petición neutra: la misma para cualquier proveedor. */
export function construirPeticion(contexto) {
  const datos = construirContextoIA(contexto)
  return {
    instruccion: INSTRUCCION,
    datos: JSON.stringify({
      ...datos,
      comprobacionesAutomaticas: detectarAnomalias(datos).map((anomalia) => anomalia.texto),
      fechasDelExpediente: listarFechas(datos),
      comprobacionesSugeridas: listarComprobaciones(datos),
    }),
    esquema: ESQUEMA,
    // 0 reduce la variación entre ejecuciones; no la elimina.
    temperatura: 0,
    maxTokensSalida: 3072,
  }
}

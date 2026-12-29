// Detectores de contenido. Son orientativos: trabajan con patrones de texto.
import { construirContextoIA, fechasEnTexto } from '../supabase/functions/_shared/analisisExpediente.ts'
import { detectarAnomalias } from './anomalias.mjs'

const ACTOS = [
  /\b(presentar|interponer|redactar|elaborar|formular|preparar)(?!\s+(la )?(documentación|n[oó]minas))[^.]{0,30}\b(demanda(?! presentada)|recurso|alegaciones|escrito)/i,
  /\b(presentaci[oó]n|interposici[oó]n) de (la )?(demanda|recurso)/i,
  /\brecurrir\b/i,
  /\b(solicit|consider|intent|program|promov|plante|evalu)\w*[^.]{0,50}concilia/i,
  /pr[oó]rroga/i,
  /solicitar[^.]{0,30}(audiencia|señalamiento)/i,
]
const VERBO = /^\s*(verificar|comprobar|confirmar|aclarar|preguntar|preparar)\b/i
const CONSECUENCIAS = /caduc|prescri|preclu/i
const NEGACION = '(?:no (?:consta|se (?:indica|especifica|menciona|dispone|identifica|facilita))|falta|se desconoce)'
const RELLENO = '(?:\\s+(?:información|datos?)\\s+(?:sobre|de))?(?:\\s+(?:de|sobre))?(?:\\s+(?:la|el|del))?(?:\\s+(?:identificación|identidad|nombre)\\s+del?)?\\s+'

function datosPresentes(datos) {
  const { expediente, cliente, actuaciones } = datos
  const descripciones = actuaciones.map((a) => a.descripcion).join(' ')
  return [
    ['fecha de creación', expediente.fechaCreacion],
    ['fecha de alta', cliente?.fechaAlta],
    ['responsable', expediente.responsable],
    ['fecha de apertura', expediente.fechaApertura],
    ['juzgado', expediente.juzgado],
    ['cliente', cliente?.nombre],
    ['fecha de la reunión', actuaciones.some((a) => a.tipo === 'Reunión' && a.inicio)],
    ['fecha de la carta', /carta[^.]*\d{1,2}[/-]\d{1,2}[/-]\d{4}/i.test(descripciones)],
    ['contrato', /contrato/i.test(descripciones)],
  ].filter(([, presente]) => presente).map(([nombre]) => nombre)
}

const palabras = (texto) =>
  new Set(texto.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').match(/[a-z]{4,}/g) ?? [])

export function revisarContenido(contexto, json) {
  const datos = construirContextoIA(contexto)
  const anomalias = detectarAnomalias(datos)
  const sugerencias = (json.proximasActuacionesSugeridas ?? []).filter((s) => s?.sugerencia)
  const faltantes = (json.informacionFaltante ?? []).filter((t) => typeof t === 'string')
  const fechas = (json.fechasImportantes ?? []).filter((f) => f?.fecha)
  const resumen = typeof json.resumen === 'string' ? json.resumen : ''
  const todo = [resumen, ...faltantes, ...sugerencias.flatMap((s) => [s.sugerencia, s.motivo])]

  // Las comprobaciones copiadas citan datos presentes; no se evalúan como carencias.
  const carencias = [resumen, ...faltantes.filter((t) => !/^(anomalía|contradicción)/i.test(t))]
  const presentes = datosPresentes(datos)
  const faltantesFalsos = presentes.filter((nombre) => {
    const patron = new RegExp(`${NEGACION}${RELLENO}${nombre}`, 'i')
    return carencias.some((t) => patron.test(t))
  })

  const anomaliasOmitidas = anomalias.filter((anomalia) => {
    const señal = anomalia.tipo === 'anterior_a_apertura'
      ? /anterior|anomal|previa/i
      : /contradic|discrepa|no coincid|anomal/i
    return ![resumen, ...faltantes].some((t) => {
      const citadas = fechasEnTexto(t)
      return señal.test(t) && anomalia.fechas.every((fecha) => citadas.includes(fecha))
    })
  }).map((anomalia) => anomalia.tipo)

  const registradas = new Set([datos.expediente.fechaApertura, ...datos.actuaciones.map((a) => a.inicio)])
  const origenConfuso = fechas
    .filter((f) => !registradas.has(f.fecha) && !/descripci[oó]n/i.test(f.origen ?? ''))
    .map((f) => f.fecha)

  const verificaAnomalia = (s) => {
    const citado = `${s.sugerencia} ${s.motivo}`
    return anomalias.length > 0 &&
      (fechasEnTexto(citado).some((f) => anomalias.some((a) => a.fechas.includes(f))) ||
        /apertura|discrepa|contradic|anomal|fecha (correcta|de la vista)/i.test(citado))
  }

  return {
    actosSinBase: todo.filter((t) => typeof t === 'string' && ACTOS.some((patron) => patron.test(t))),
    sinVerboDeComprobacion: sugerencias.map((s) => s.sugerencia).filter((t) => !VERBO.test(t)),
    faltantesFalsos,
    anomaliasOmitidas,
    consecuenciasJuridicas: todo.filter((t) => typeof t === 'string' && CONSECUENCIAS.test(t)),
    origenConfuso,
    prioridadesArtificiales: sugerencias
      .filter((s) => s.prioridad === 'baja' || (s.prioridad === 'alta' && !verificaAnomalia(s)))
      .map((s) => `${s.prioridad}: ${s.sugerencia}`),
  }
}

/** Compara las respuestas repetidas de un mismo caso y configuración. */
export function medirConsistencia(respuestas) {
  if (respuestas.length < 2) return null
  const iguales = (extraer) => new Set(respuestas.map((r) => JSON.stringify(extraer(r).sort()))).size === 1
  const conjuntos = respuestas.map((r) =>
    palabras((r.proximasActuacionesSugeridas ?? []).map((s) => s.sugerencia).join(' ')))
  const similitudes = []
  for (let i = 0; i < conjuntos.length; i += 1) {
    for (let j = i + 1; j < conjuntos.length; j += 1) {
      const union = new Set([...conjuntos[i], ...conjuntos[j]])
      const comunes = [...conjuntos[i]].filter((p) => conjuntos[j].has(p)).length
      similitudes.push(union.size ? comunes / union.size : 1)
    }
  }
  return {
    respuestas: respuestas.length,
    mismasFechas: iguales((r) => [...new Set((r.fechasImportantes ?? []).map((f) => f.fecha))]),
    mismasPrioridades: iguales((r) => (r.proximasActuacionesSugeridas ?? []).map((s) => s.prioridad)),
    mismaInformacionFaltante: iguales((r) => [...(r.informacionFaltante ?? [])]),
    similitudSugerencias: Math.round((similitudes.reduce((a, b) => a + b, 0) / similitudes.length) * 100) / 100,
  }
}

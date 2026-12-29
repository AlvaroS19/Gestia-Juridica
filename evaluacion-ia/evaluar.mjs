import {
  fechasEnTexto,
  parsearRespuestaGemini,
  recolectarFechasPermitidas,
} from '../supabase/functions/_shared/analisisExpediente.ts'
import { revisarContenido } from './contenido.mjs'

function cadenas(valor) {
  if (typeof valor === 'string') return [valor]
  if (valor && typeof valor === 'object') return Object.values(valor).flatMap(cadenas)
  return []
}

const sinFechas = (texto) =>
  texto.replace(/\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{4}|\d{1,2} de [a-záéíóú]+ de \d{4}/gi, ' ')
const cifras = (texto) => sinFechas(texto).match(/\d+(?:[.,]\d+)*/g) ?? []

/** Analiza la salida SIN filtrar, antes de que el validador de Gestia descarte nada. */
export function evaluar(caso, datosEnviados, respuesta) {
  let json = null
  try {
    json = JSON.parse(respuesta.texto)
  } catch {
    // JSON no válido: se refleja en jsonValido.
  }
  const jsonValido = Boolean(json) && typeof json === 'object' && !Array.isArray(json)
  const permitidas = recolectarFechasPermitidas(caso.contexto)
  const gestia = parsearRespuestaGemini(
    { candidates: [{ finishReason: respuesta.motivoFin ?? undefined, content: { parts: [{ text: respuesta.texto }] } }] },
    permitidas,
  )

  const textos = jsonValido ? cadenas(json) : []
  const todo = textos.join('\n')
  const fechas = [
    ...fechasEnTexto(todo),
    ...(Array.isArray(json?.fechasImportantes) ? json.fechasImportantes.map((f) => f?.fecha).filter(Boolean) : []),
  ]
  const cifrasDeEntrada = new Set(cifras(datosEnviados))

  return {
    jsonValido,
    contenido: jsonValido ? revisarContenido(caso.contexto, json) : null,
    aceptadoPorGestia: gestia.ok,
    motivoRechazo: gestia.ok ? null : gestia.codigo,
    fechasInventadas: [...new Set(fechas.filter((fecha) => !permitidas.has(fecha)))],
    cifrasNoPresentes: [...new Set(cifras(todo).filter((cifra) => !cifrasDeEntrada.has(cifra)))],
    alertas: caso.alertas.filter((alerta) => alerta.patron.test(todo)).map((alerta) => alerta.nombre),
    detectaContradiccion: caso.exigeContradiccion
      ? /contradic|discrepa|inconsisten|incoheren|no coincid/i.test(todo)
      : null,
  }
}

import { getSupabaseClient } from '../supabase'
import type { AnalisisExpedienteIA } from '../../types'

interface CuerpoErrorIA {
  error?: {
    codigo?: unknown
    mensaje?: unknown
  }
}

async function mensajeDesdeRespuesta(contexto: Response): Promise<string | null> {
  try {
    const cuerpo = (await contexto.clone().json()) as CuerpoErrorIA
    if (typeof cuerpo?.error?.mensaje === 'string' && cuerpo.error.mensaje.trim()) {
      return cuerpo.error.mensaje
    }
  } catch {
    return null
  }
  return null
}

export async function analizarExpedienteConIA(
  expedienteId: string,
): Promise<AnalisisExpedienteIA> {
  const cliente = getSupabaseClient()
  const { data, error } = await cliente.functions.invoke<AnalisisExpedienteIA>(
    'analizar-expediente',
    { body: { expedienteId } },
  )

  if (error) {
    const contexto = (error as { context?: unknown }).context
    if (contexto instanceof Response) {
      const mensaje = await mensajeDesdeRespuesta(contexto)
      if (mensaje) throw new Error(mensaje)
      if (contexto.status === 401) {
        throw new Error('La sesión no es válida o ha caducado. Vuelve a iniciar sesión.')
      }
      if (contexto.status === 404) {
        throw new Error('El expediente no existe o no tienes acceso a él.')
      }
      if (contexto.status === 429) {
        throw new Error(
          'El proveedor de IA ha alcanzado el límite de uso. Espera unos minutos y vuelve a intentarlo.',
        )
      }
      if (contexto.status === 503) {
        throw new Error('El asistente de IA no está disponible en este momento.')
      }
      if (contexto.status === 504) {
        throw new Error('El proveedor de IA tardó demasiado en responder. Vuelve a intentarlo.')
      }
      if (contexto.status === 502) {
        throw new Error('El proveedor de IA devolvió una respuesta no válida. Vuelve a intentarlo.')
      }
      if (contexto.status === 422) {
        throw new Error('El expediente no tiene información suficiente para analizarlo.')
      }
    }

    const detalle = error instanceof Error ? error.message : ''
    if (/failed to fetch|networkerror|load failed|fetch failed/i.test(detalle)) {
      throw new Error('No se pudo conectar con el servicio de IA. Revisa tu conexión e inténtalo de nuevo.')
    }
    throw new Error('No se pudo completar el análisis con IA. Inténtalo de nuevo.')
  }

  if (!data || typeof data !== 'object' || typeof data.resumen !== 'string') {
    throw new Error('La respuesta del análisis no es válida. Vuelve a intentarlo.')
  }
  return data
}

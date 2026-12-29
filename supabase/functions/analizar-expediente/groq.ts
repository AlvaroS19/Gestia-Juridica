import type { SolicitudIA } from '../_shared/analisisGroq.ts'
import type { MotivoErrorIA, ResultadoLlamadaIA } from './handler.ts'

export const PLAZO_MS = 20_000
const URL_GROQ = 'https://api.groq.com/openai/v1/chat/completions'

export interface OpcionesGroq {
  apiKey: string
  fetch?: typeof fetch
  plazoMs?: number
}

function motivoHttp(estado: number): MotivoErrorIA {
  if (estado === 401 || estado === 403) return 'autenticacion'
  if (estado === 404) return 'modelo'
  if (estado === 408) return 'tiempo_agotado'
  if (estado === 413) return 'demasiado_grande'
  if (estado === 429 || estado === 498) return 'cuota'
  return 'proveedor'
}

/**
 * Un solo intento, sin reintentos, para no multiplicar el consumo.
 * El registro no incluye claves, datos del expediente ni texto del proveedor.
 */
export async function llamarGroq(
  solicitud: SolicitudIA,
  { apiKey, fetch: pedir = fetch, plazoMs = PLAZO_MS }: OpcionesGroq,
): Promise<ResultadoLlamadaIA> {
  const inicio = performance.now()
  let statusHttp: number | null = null
  let requestId: string | null = null
  let tokensEntrada: number | null = null
  let tokensSalida: number | null = null

  const finalizar = (resultado: ResultadoLlamadaIA): ResultadoLlamadaIA => {
    console.info(
      JSON.stringify({
        evento: 'ia_llamada',
        proveedor: 'groq',
        modelo: solicitud.modelo,
        ok: resultado.ok,
        motivo: resultado.ok ? 'ok' : resultado.motivo,
        statusHttp,
        requestId,
        tokensEntrada,
        tokensSalida,
        duracionMs: Math.round(performance.now() - inicio),
      }),
    )
    return resultado
  }
  const fallo = (motivo: MotivoErrorIA) => finalizar({ ok: false, motivo })

  if (!apiKey) return fallo('no_configurada')

  const signal = AbortSignal.timeout(plazoMs)
  try {
    const respuesta = await pedir(URL_GROQ, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: solicitud.modelo,
        messages: [
          { role: 'system', content: solicitud.instruccion },
          { role: 'user', content: solicitud.datos },
        ],
        temperature: 0,
        max_completion_tokens: solicitud.maxTokensSalida,
        reasoning_effort: 'low',
        include_reasoning: false,
        response_format: {
          type: 'json_schema',
          json_schema: { name: 'analisis_expediente', strict: true, schema: solicitud.esquema },
        },
      }),
      signal,
      redirect: 'error',
    })
    statusHttp = respuesta.status

    if (!respuesta.ok) {
      // En un 400 se lee el cuerpo solo para distinguir un JSON mal generado.
      if (respuesta.status === 400) {
        const detalle = await respuesta.text().catch(() => '')
        return fallo(detalle.includes('json_validate_failed') ? 'respuesta_invalida' : 'proveedor')
      }
      respuesta.body?.cancel().catch(() => {})
      return fallo(motivoHttp(respuesta.status))
    }

    const cuerpo = await respuesta.json()
    requestId = typeof cuerpo?.id === 'string' ? cuerpo.id.slice(0, 128) : null
    tokensEntrada = cuerpo?.usage?.prompt_tokens ?? null
    tokensSalida = cuerpo?.usage?.completion_tokens ?? null
    const eleccion = cuerpo?.choices?.[0]
    const texto = eleccion?.message?.content
    // Una respuesta cortada o sin texto no es utilizable.
    if (eleccion?.finish_reason !== 'stop' || typeof texto !== 'string') {
      return fallo('respuesta_invalida')
    }
    return finalizar({ ok: true, texto })
  } catch (error) {
    if (signal.aborted) return fallo('tiempo_agotado')
    return fallo(error instanceof SyntaxError ? 'respuesta_invalida' : 'red')
  }
}

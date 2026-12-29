// Adaptador de OpenRouter. Misma interfaz que gemini.mjs.

// El validador usa los motivos de fin de Gemini.
const MOTIVOS_FIN = { stop: 'STOP', length: 'MAX_TOKENS' }

/**
 * El modelo gratuito admite JSON, pero no hace cumplir un esquema: sin describirlo
 * no conocería los campos. Se añade detrás del prompt común, que no cambia.
 */
export const instruccionConFormato = (peticion) =>
  `${peticion.instruccion}

Responde únicamente con un objeto JSON, sin markdown, que siga este JSON Schema:
${JSON.stringify(peticion.esquema)}`

export function crearAdaptadorOpenRouter({ apiKey, modelo, nivelRazonamiento, fetch: pedir }) {
  return {
    async generar(peticion, signal) {
      const respuesta = await pedir('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model: modelo,
          messages: [
            { role: 'system', content: instruccionConFormato(peticion) },
            { role: 'user', content: peticion.datos },
          ],
          temperature: peticion.temperatura,
          max_tokens: peticion.maxTokensSalida,
          reasoning: { effort: nivelRazonamiento },
          response_format: { type: 'json_object' },
        }),
        signal,
      })
      const base = {
        statusHttp: respuesta.status,
        requestId: null,
        texto: '',
        motivoFin: null,
        tokens: { entrada: null, salida: null, razonamiento: null, total: null },
        error: null,
      }
      // Los datos son ficticios: el mensaje sirve para depurar. Se oculta la clave.
      const depurar = (detalle) => detalle.split(apiKey).join('[clave]').replace(/\s+/g, ' ').slice(0, 400)
      if (!respuesta.ok) return { ...base, error: depurar(await respuesta.text()) }

      const cuerpo = await respuesta.json()
      const eleccion = cuerpo.choices?.[0]
      // OpenRouter puede comunicar un fallo del proveedor dentro de un HTTP 200.
      const fallo = cuerpo.error ?? eleccion?.error
      if (fallo || eleccion?.finish_reason === 'error') {
        const codigo = Number.isInteger(fallo?.code) && fallo.code >= 400 ? fallo.code : 502
        return {
          ...base,
          statusHttp: codigo,
          error: depurar(`Error dentro de una respuesta HTTP 200: ${fallo?.message ?? 'sin detalle'}`),
        }
      }
      const motivo = eleccion?.finish_reason
      const uso = cuerpo.usage ?? {}
      const razonamiento = uso.completion_tokens_details?.reasoning_tokens ?? null
      return {
        ...base,
        requestId: cuerpo.id ?? null,
        texto: typeof eleccion?.message?.content === 'string' ? eleccion.message.content : '',
        motivoFin: motivo ? (MOTIVOS_FIN[motivo] ?? String(motivo).toUpperCase()) : null,
        tokens: {
          entrada: uso.prompt_tokens ?? null,
          // Como en Gemini, "salida" no incluye el razonamiento.
          salida: uso.completion_tokens === undefined ? null : uso.completion_tokens - (razonamiento ?? 0),
          razonamiento,
          total: uso.total_tokens ?? null,
        },
      }
    },
  }
}

// Adaptador de Groq. Misma interfaz que gemini.mjs.

// El validador usa los motivos de fin de Gemini.
const MOTIVOS_FIN = { stop: 'STOP', length: 'MAX_TOKENS' }

export function crearAdaptadorGroq({ apiKey, modelo, nivelRazonamiento, fetch: pedir }) {
  return {
    async generar(peticion, signal) {
      const respuesta = await pedir('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model: modelo,
          messages: [
            { role: 'system', content: peticion.instruccion },
            { role: 'user', content: peticion.datos },
          ],
          temperature: peticion.temperatura,
          max_completion_tokens: peticion.maxTokensSalida,
          reasoning_effort: nivelRazonamiento,
          include_reasoning: false,
          response_format: {
            type: 'json_schema',
            json_schema: { name: 'analisis_expediente', strict: true, schema: peticion.esquema },
          },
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
      if (!respuesta.ok) {
        // Los datos son ficticios: el mensaje sirve para depurar. Se oculta la clave.
        const detalle = (await respuesta.text()).split(apiKey).join('[clave]')
        return { ...base, error: detalle.replace(/\s+/g, ' ').slice(0, 400) }
      }
      const cuerpo = await respuesta.json()
      const eleccion = cuerpo.choices?.[0]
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
          // Si se desglosa el razonamiento, "salida" no lo incluye (como en Gemini).
          salida: uso.completion_tokens === undefined ? null : uso.completion_tokens - (razonamiento ?? 0),
          razonamiento,
          total: uso.total_tokens ?? null,
        },
      }
    },
  }
}

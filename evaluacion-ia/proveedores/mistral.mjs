// Adaptador de Mistral (endpoint europeo). Misma interfaz que gemini.mjs.

// El validador usa los motivos de fin de Gemini.
const MOTIVOS_FIN = { stop: 'STOP', length: 'MAX_TOKENS', model_length: 'MAX_TOKENS' }

function extraerTexto(contenido) {
  if (typeof contenido === 'string') return contenido
  if (!Array.isArray(contenido)) return ''
  // Se descartan los bloques de razonamiento.
  return contenido
    .filter((parte) => parte?.type === 'text' && typeof parte.text === 'string')
    .map((parte) => parte.text)
    .join('')
}

export function crearAdaptadorMistral({ apiKey, modelo, nivelRazonamiento, fetch: pedir }) {
  return {
    async generar(peticion, signal) {
      const respuesta = await pedir('https://api.eu.mistral.ai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model: modelo,
          messages: [
            { role: 'system', content: peticion.instruccion },
            { role: 'user', content: peticion.datos },
          ],
          temperature: peticion.temperatura,
          max_tokens: peticion.maxTokensSalida,
          reasoning_effort: nivelRazonamiento,
          response_format: {
            type: 'json_schema',
            json_schema: { name: 'analisis_expediente', schema: peticion.esquema, strict: true },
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
      return {
        ...base,
        requestId: cuerpo.id ?? null,
        texto: extraerTexto(eleccion?.message?.content),
        motivoFin: motivo ? (MOTIVOS_FIN[motivo] ?? String(motivo).toUpperCase()) : null,
        // Mistral no desglosa aquí los tokens de razonamiento.
        tokens: {
          entrada: uso.prompt_tokens ?? null,
          salida: uso.completion_tokens ?? null,
          razonamiento: null,
          total: uso.total_tokens ?? null,
        },
      }
    },
  }
}

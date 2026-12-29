// Adaptador de Gemini. Interfaz común a cualquier adaptador:
//   generar(peticion, signal) -> { statusHttp, requestId, texto, motivoFin, tokens, error }
// "tokens" = { entrada, salida, razonamiento, total }; null si el proveedor no lo indica.

export function crearAdaptadorGemini({ apiKey, modelo, nivelRazonamiento, fetch: pedir }) {
  return {
    async generar(peticion, signal) {
      const respuesta = await pedir(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelo)}:generateContent`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: peticion.instruccion }] },
            contents: [{ role: 'user', parts: [{ text: peticion.datos }] }],
            generationConfig: {
              temperature: peticion.temperatura,
              maxOutputTokens: peticion.maxTokensSalida,
              responseMimeType: 'application/json',
              responseJsonSchema: peticion.esquema,
              thinkingConfig: { thinkingLevel: nivelRazonamiento },
            },
          }),
          signal,
        },
      )
      const base = {
        statusHttp: respuesta.status,
        requestId: respuesta.headers.get('x-goog-request-id'),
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
      const candidato = cuerpo.candidates?.[0]
      const uso = cuerpo.usageMetadata ?? {}
      return {
        ...base,
        texto: (candidato?.content?.parts ?? [])
          .filter((parte) => !parte.thought && typeof parte.text === 'string')
          .map((parte) => parte.text)
          .join(''),
        motivoFin: candidato?.finishReason ?? null,
        tokens: {
          entrada: uso.promptTokenCount ?? null,
          salida: uso.candidatesTokenCount ?? null,
          razonamiento: uso.thoughtsTokenCount ?? null,
          total: uso.totalTokenCount ?? null,
        },
      }
    },
  }
}

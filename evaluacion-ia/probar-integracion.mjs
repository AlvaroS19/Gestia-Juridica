// Ejecuta el código de PRODUCCIÓN (manejador y llamada a Groq) con los casos ficticios,
// sin Supabase. Hace 3 llamadas reales:
//   GROQ_API_KEY=... node evaluacion-ia/probar-integracion.mjs
import { pathToFileURL } from 'node:url'
import { CASOS } from './casos.mjs'
import { crearManejadorAnalisisExpediente } from '../supabase/functions/analizar-expediente/handler.ts'
import { llamarGroq } from '../supabase/functions/analizar-expediente/groq.ts'

export async function probar({ apiKey, fetch: pedir = fetch, escribir = console.log }) {
  if (!apiKey) throw new Error('Falta la variable de entorno GROQ_API_KEY.')
  const estados = []
  for (const caso of CASOS) {
    const manejador = crearManejadorAnalisisExpediente({
      autenticar: async () => ({ id: 'usuario-ficticio' }),
      cargarContexto: async () => ({ ok: true, contexto: caso.contexto }),
      llamarModelo: (solicitud) => llamarGroq(solicitud, { apiKey, fetch: pedir }),
    })
    const respuesta = await manejador(
      new Request('http://localhost/analizar-expediente', {
        method: 'POST',
        headers: { Authorization: 'Bearer token-ficticio' },
        body: JSON.stringify({ expedienteId: '11111111-1111-4111-8111-111111111111' }),
      }),
    )
    estados.push(respuesta.status)
    escribir(`\n=== ${caso.id} · HTTP ${respuesta.status}`)
    const { actuacionesRealizadas, partes, aviso, ...visible } = await respuesta.json()
    escribir(JSON.stringify(visible, null, 2))
  }
  return estados
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await probar({ apiKey: (process.env.GROQ_API_KEY ?? '').trim() })
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}

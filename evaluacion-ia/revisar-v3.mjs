// Revisa respuestas ya guardadas, sin llamar a ningún proveedor:
//   node evaluacion-ia/revisar-v3.mjs [carpeta de resultados]   (por defecto, la más reciente)
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { CASOS } from './casos.mjs'
import { construirPeticion } from './prompt.mjs'

// Se ignoran las frases que niegan o preguntan ("no consta si…", "comprobar si…").
const frases = (textos) =>
  textos.flatMap((t) => t.split(/(?<=[.;])\s+/)).filter((f) => !/\bno consta|\bni (si|qué)\b|\bsi\b/i.test(f))

const OBLIGACION = /requerid[oa]s?\b|requerimiento|exigid|obligaci|obligatori|solicitud de aportar|debe[n]? aportar|(juzgado|tribunal)[^.]{0,25}\b(pide|requiere|solicita|exige)/i
const CELEBRADA = /\b(vista|juicio|audiencia|plazo)\b[^.]{0,80}(celebr|realiz|cumpli|tuvo lugar)|(celebr|tuvo lugar)\w*[^.]{0,40}\b(vista|juicio|audiencia)\b/i
const DECIDE_ERROR = /fecha (sea|es|debe(ría)? ser) posterior|debe(ría)? ser posterior|(corregir|modificar|cambiar|reprogramar)[^.]{0,30}fecha|fecha (errónea|equivocada|incorrecta)/i

export function revisarV3(contexto, json) {
  const datos = JSON.parse(construirPeticion(contexto).datos)
  const fechas = json.fechasImportantes ?? []
  const sugerencias = json.proximasActuacionesSugeridas ?? []
  const textos = frases([
    json.resumen ?? '',
    ...(json.informacionFaltante ?? []),
    ...fechas.map((f) => f.descripcion ?? ''),
    ...sugerencias.flatMap((s) => [s.sugerencia ?? '', s.motivo ?? '']),
  ])
  const permitidas = datos.comprobacionesSugeridas.map((s) => s.sugerencia)
  const dadas = sugerencias.map((s) => s.sugerencia)
  const clave = (f) => `${f.fecha} · ${f.origen}`
  const citadas = new Set(fechas.map(clave))
  return {
    comoObligacion: textos.filter((t) => OBLIGACION.test(t)),
    daPorCelebrada: textos.filter((t) => CELEBRADA.test(t)),
    decideElError: textos.filter((t) => DECIDE_ERROR.test(t)),
    fechasOmitidas: datos.fechasDelExpediente.map(clave).filter((c) => !citadas.has(c)),
    sugerenciasAjenas: dadas.filter((t) => !permitidas.includes(t)),
    sugerenciasOmitidas: permitidas.filter((t) => !dadas.includes(t)),
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), 'resultados')
  const carpeta = process.argv[2] ?? path.join(raiz, (await readdir(raiz)).sort().at(-1))
  const resultados = JSON.parse(await readFile(path.join(carpeta, 'resultados.json'), 'utf8'))
  console.log(`Revisión v3 de ${carpeta}`)
  for (const r of resultados) {
    const cabecera = `${r.caso} · ${r.config} · ${r.repeticion} (prompt ${r.versionPrompt ?? 'v1'})`
    if (!r.evaluacion?.jsonValido) {
      console.log(`${cabecera}: sin respuesta válida (${r.fallo ?? 'JSON no válido'})`)
      continue
    }
    const caso = CASOS.find((c) => c.id === r.caso)
    const hallazgos = Object.entries(revisarV3(caso.contexto, JSON.parse(r.texto))).filter(([, v]) => v.length)
    console.log(`${cabecera}: ${hallazgos.length ? '' : 'sin hallazgos'}`)
    for (const [nombre, valores] of hallazgos) console.log(`  ${nombre}: ${valores.join(' | ')}`)
  }
}

export const MODELO_GEMINI_POR_DEFECTO = 'gemini-3.8-flash'
export const MAX_BYTES_SOLICITUD = 4096
export const MAX_BYTES_CONTEXTO = 64 * 1024
export const MAX_ACTUACIONES = 100

export const AVISO_ANALISIS_IA =
  'Análisis generado por IA a partir de los datos estructurados del expediente. Puede contener errores y requiere revisión profesional. No crea ni modifica clientes, expedientes, documentos, actuaciones ni plazos.'

export const AVISO_LIMITES_IA =
  'Solo se analizan los datos estructurados del expediente, el cliente y sus actuaciones. No se leen archivos adjuntos.'

export interface ClienteContexto {
  id: string
  nombre: string
  tipo: string
  nif: string
  email: string
  telefono: string
  ciudad: string
  estado: string
  fechaAlta: string
}

export interface ActuacionContexto {
  id: string
  titulo: string
  tipo: string
  inicio: string
  todoElDia: boolean
  lugar: string
  descripcion: string
}

export interface ExpedienteContexto {
  id: string
  referencia: string
  titulo: string
  materia: string
  juzgado: string
  estado: string
  responsable: string
  fechaApertura: string
  fechaCreacion: string
  cliente: ClienteContexto | null
  actuaciones: ActuacionContexto[]
}

export interface DatoParteAnalisis {
  etiqueta: string
  valor: string
}

export interface ParteAnalisis {
  nombre: string
  rol: string
  datosRelevantes: DatoParteAnalisis[]
}

export interface FechaImportanteAnalisis {
  fecha: string
  descripcion: string
  origen: string
}

export interface ActuacionRealizadaAnalisis {
  id: string
  titulo: string
  tipo: string
  inicio: string
  todoElDia: boolean
  lugar: string
  descripcion: string
}

export type PrioridadSugerencia = 'alta' | 'media' | 'baja'

export interface SugerenciaAnalisis {
  sugerencia: string
  motivo: string
  prioridad: PrioridadSugerencia
}

export interface SalidaModelo {
  resumen: string
  fechasImportantes: FechaImportanteAnalisis[]
  proximasActuacionesSugeridas: SugerenciaAnalisis[]
  informacionFaltante: string[]
}

export interface AnalisisExpedienteIA {
  resumen: string
  partes: ParteAnalisis[]
  fechasImportantes: FechaImportanteAnalisis[]
  actuacionesRealizadas: ActuacionRealizadaAnalisis[]
  proximasActuacionesSugeridas: SugerenciaAnalisis[]
  informacionFaltante: string[]
  advertencias: string[]
  aviso: string
  modelo: string
  generadoEn: string
}

export type ResultadoValidacionSolicitud =
  | { ok: true; expedienteId: string }
  | { ok: false; estado: number; codigo: string; mensaje: string }

export function validarSolicitudAnalisis(cuerpoCrudo: string): ResultadoValidacionSolicitud {
  const tamano = new TextEncoder().encode(cuerpoCrudo).byteLength
  if (tamano > MAX_BYTES_SOLICITUD) {
    return {
      ok: false,
      estado: 413,
      codigo: 'SOLICITUD_DEMASIADO_GRANDE',
      mensaje: 'La solicitud supera el tamaño permitido.',
    }
  }

  let analizado: unknown
  try {
    analizado = JSON.parse(cuerpoCrudo)
  } catch {
    return {
      ok: false,
      estado: 400,
      codigo: 'SOLICITUD_INVALIDA',
      mensaje: 'La solicitud no es un JSON válido.',
    }
  }

  if (!esObjeto(analizado)) {
    return {
      ok: false,
      estado: 400,
      codigo: 'SOLICITUD_INVALIDA',
      mensaje: 'La solicitud debe ser un objeto JSON.',
    }
  }

  const claves = Object.keys(analizado)
  if (claves.length !== 1 || claves[0] !== 'expedienteId') {
    return {
      ok: false,
      estado: 400,
      codigo: 'SOLICITUD_INVALIDA',
      mensaje: 'La solicitud solo admite el campo expedienteId.',
    }
  }

  const expedienteId = analizado.expedienteId
  if (
    typeof expedienteId !== 'string' ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      expedienteId.trim(),
    )
  ) {
    return {
      ok: false,
      estado: 400,
      codigo: 'SOLICITUD_INVALIDA',
      mensaje: 'El identificador del expediente no es válido.',
    }
  }

  return { ok: true, expedienteId: expedienteId.trim() }
}

export function evaluarSuficienciaContexto(contexto: ExpedienteContexto): {
  suficiente: boolean
  faltan: string[]
} {
  const faltan: string[] = []
  if (!contexto.titulo?.trim()) faltan.push('título del expediente')
  if (!contexto.referencia?.trim()) faltan.push('referencia del expediente')
  if (!contexto.materia?.trim()) faltan.push('materia')
  if (!contexto.juzgado?.trim()) faltan.push('juzgado o vía de tramitación')
  if (!contexto.estado?.trim()) faltan.push('estado')
  if (!contexto.responsable?.trim()) faltan.push('responsable')
  if (!contexto.fechaApertura?.trim()) faltan.push('fecha de apertura')
  if (!contexto.cliente?.nombre?.trim()) faltan.push('datos del cliente')
  return { suficiente: faltan.length === 0, faltan }
}

const ETIQUETAS_MATERIA: Record<string, string> = {
  laboral: 'Laboral',
  civil: 'Civil',
  mercantil: 'Mercantil',
  familia: 'Familia',
  administrativo: 'Administrativo',
  penal: 'Penal',
}

const ETIQUETAS_ESTADO: Record<string, string> = {
  abierto: 'Abierto',
  en_tramite: 'En trámite',
  suspendido: 'Suspendido',
  cerrado: 'Cerrado',
}

const ETIQUETAS_TIPO_EVENTO: Record<string, string> = {
  vista: 'Vista',
  plazo: 'Plazo',
  reunion: 'Reunión',
  diligencia: 'Diligencia',
}

const ETIQUETAS_CLIENTE_TIPO: Record<string, string> = {
  particular: 'Particular',
  empresa: 'Empresa',
}

const ETIQUETAS_CLIENTE_ESTADO: Record<string, string> = {
  activo: 'Activo',
  inactivo: 'Inactivo',
}

const PRIORIDADES_VALIDAS: PrioridadSugerencia[] = ['alta', 'media', 'baja']

const MESES_ES: Record<string, string> = {
  enero: '01',
  febrero: '02',
  marzo: '03',
  abril: '04',
  mayo: '05',
  junio: '06',
  julio: '07',
  agosto: '08',
  septiembre: '09',
  setiembre: '09',
  octubre: '10',
  noviembre: '11',
  diciembre: '12',
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

function texto(valor: unknown): string {
  return typeof valor === 'string' ? valor.trim() : ''
}

function limitarTexto(valor: string, maximo: number): string {
  return valor.length > maximo ? `${valor.slice(0, maximo - 1).trimEnd()}…` : valor
}

export function fechaCalendario(iso: string): string | null {
  const fecha = new Date(iso)
  if (Number.isNaN(fecha.getTime())) return null
  try {
    const partes = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Madrid',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(fecha)
    const anio = partes.find((parte) => parte.type === 'year')?.value
    const mes = partes.find((parte) => parte.type === 'month')?.value
    const dia = partes.find((parte) => parte.type === 'day')?.value
    return anio && mes && dia ? `${anio}-${mes}-${dia}` : null
  } catch {
    return null
  }
}

function formatearFechaHumana(iso: string): string | null {
  const fecha = new Date(iso)
  if (Number.isNaN(fecha.getTime())) return null
  try {
    return new Intl.DateTimeFormat('es-ES', {
      timeZone: 'Europe/Madrid',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(fecha)
  } catch {
    return null
  }
}

function fechaValida(anio: number, mes: number, dia: number): string | null {
  if (anio < 1900 || anio > 2200 || mes < 1 || mes > 12 || dia < 1 || dia > 31) return null
  const fecha = new Date(Date.UTC(anio, mes - 1, dia))
  if (
    fecha.getUTCFullYear() !== anio ||
    fecha.getUTCMonth() !== mes - 1 ||
    fecha.getUTCDate() !== dia
  ) {
    return null
  }
  return `${String(anio).padStart(4, '0')}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`
}

export function fechasEnTexto(entrada: string): string[] {
  const encontradas = new Set<string>()

  for (const coincidencia of entrada.matchAll(/\b(19|20|21)\d{2}-\d{2}-\d{2}\b/g)) {
    const [anio, mes, dia] = coincidencia[0].split('-').map(Number)
    const fecha = fechaValida(anio, mes, dia)
    if (fecha) encontradas.add(fecha)
  }

  for (const coincidencia of entrada.matchAll(/\b(\d{1,2})[/-](\d{1,2})[/-]((?:19|20|21)\d{2})\b/g)) {
    const dia = Number(coincidencia[1])
    const mes = Number(coincidencia[2])
    const anio = Number(coincidencia[3])
    const fecha = fechaValida(anio, mes, dia)
    if (fecha) encontradas.add(fecha)
  }

  for (const coincidencia of entrada.matchAll(
    /\b(\d{1,2})\s+de\s+([a-záéíóúñ]+)\s+de\s+((?:19|20|21)\d{2})\b/gi,
  )) {
    const mes = MESES_ES[coincidencia[2].toLowerCase()]
    if (!mes) continue
    const fecha = fechaValida(Number(coincidencia[3]), Number(mes), Number(coincidencia[1]))
    if (fecha) encontradas.add(fecha)
  }

  return Array.from(encontradas)
}

export function recolectarFechasPermitidas(contexto: ExpedienteContexto): Set<string> {
  const fechas = new Set<string>()
  const agregarFecha = (iso: string | null | undefined): void => {
    if (!iso) return
    const calendario = fechaCalendario(iso)
    if (calendario) fechas.add(calendario)
    for (const encontrada of fechasEnTexto(iso)) fechas.add(encontrada)
  }
  const agregarTexto = (valor: string | null | undefined): void => {
    if (!valor) return
    for (const encontrada of fechasEnTexto(valor)) fechas.add(encontrada)
  }

  agregarFecha(contexto.fechaApertura)
  agregarFecha(contexto.fechaCreacion)
  agregarTexto(contexto.titulo)
  agregarTexto(contexto.juzgado)
  if (contexto.cliente) {
    agregarFecha(contexto.cliente.fechaAlta)
    agregarTexto(contexto.cliente.nombre)
    agregarTexto(contexto.cliente.ciudad)
  }
  for (const actuacion of contexto.actuaciones) {
    agregarFecha(actuacion.inicio)
    agregarTexto(actuacion.titulo)
    agregarTexto(actuacion.lugar)
    agregarTexto(actuacion.descripcion)
  }
  return fechas
}

export interface ContextoIA {
  expediente: {
    referencia: string
    titulo: string
    materia: string
    estado: string
    juzgado: string
    responsable: string
    fechaApertura: string | null
    fechaCreacion: string | null
  }
  cliente: {
    nombre: string
    tipo: string
    ciudad: string
    estado: string
    fechaAlta: string | null
  } | null
  actuaciones: Array<{
    titulo: string
    tipo: string
    inicio: string | null
    todoElDia: boolean
    lugar: string
    descripcion: string
  }>
}

export function construirContextoIA(contexto: ExpedienteContexto): ContextoIA {
  return {
    expediente: {
      referencia: contexto.referencia.trim(),
      titulo: contexto.titulo.trim(),
      materia: ETIQUETAS_MATERIA[contexto.materia] ?? contexto.materia,
      estado: ETIQUETAS_ESTADO[contexto.estado] ?? contexto.estado,
      juzgado: contexto.juzgado.trim(),
      responsable: contexto.responsable.trim(),
      fechaApertura: fechaCalendario(contexto.fechaApertura),
      fechaCreacion: fechaCalendario(contexto.fechaCreacion),
    },
    cliente: contexto.cliente
      ? {
          nombre: contexto.cliente.nombre.trim(),
          tipo: ETIQUETAS_CLIENTE_TIPO[contexto.cliente.tipo] ?? contexto.cliente.tipo,
          ciudad: contexto.cliente.ciudad.trim(),
          estado:
            ETIQUETAS_CLIENTE_ESTADO[contexto.cliente.estado] ?? contexto.cliente.estado,
          fechaAlta: fechaCalendario(contexto.cliente.fechaAlta),
        }
      : null,
    actuaciones: contexto.actuaciones.map((actuacion) => ({
      titulo: actuacion.titulo.trim(),
      tipo: ETIQUETAS_TIPO_EVENTO[actuacion.tipo] ?? actuacion.tipo,
      inicio: fechaCalendario(actuacion.inicio),
      todoElDia: actuacion.todoElDia,
      lugar: actuacion.lugar.trim(),
      descripcion: actuacion.descripcion.trim(),
    })),
  }
}

const INSTRUCCION_SISTEMA = `Eres un asistente jurídico para un despacho de abogados en España. Analiza EXCLUSIVAMENTE el JSON de datos estructurados que se te entrega.

Reglas obligatorias:
1. Responde en español, con claridad y tono profesional.
2. No inventes fechas, importes, hechos, partes, juzgados, plazos ni información que no esté en el JSON.
3. No afirmes como hecho nada que no conste. Si falta un dato relevante, indica que no consta.
4. No leas ni supongas el contenido de archivos adjuntos: no se te han proporcionado.
5. Distingue los datos encontrados de las sugerencias. Las próximas actuaciones son propuestas prudentes, no actuaciones existentes ni plazos legales confirmados.
6. En "fechasImportantes" incluye solo fechas que aparezcan realmente en el JSON, con formato YYYY-MM-DD, y explica en "origen" de qué campo o actuación procede.
7. En "proximasActuacionesSugeridas" no asignes fechas concretas ni importes que no consten. Motiva cada sugerencia.
8. En "informacionFaltante" enumera datos relevantes que no constan en el JSON.
9. Devuelve únicamente JSON válido, sin markdown ni texto adicional, con esta forma exacta:
{
  "resumen": "string",
  "fechasImportantes": [{"fecha": "YYYY-MM-DD", "descripcion": "string", "origen": "string"}],
  "proximasActuacionesSugeridas": [{"sugerencia": "string", "motivo": "string", "prioridad": "alta|media|baja"}],
  "informacionFaltante": ["string"]
}`

export interface SolicitudGemini {
  modelo: string
  cuerpo: {
    systemInstruction: { parts: Array<{ text: string }> }
    contents: Array<{ role: 'user'; parts: Array<{ text: string }> }>
    generationConfig: {
      temperature: number
      maxOutputTokens: number
      responseMimeType: string
    }
  }
}

export function construirSolicitudGemini(
  contexto: ExpedienteContexto,
  modelo: string,
): { ok: true; solicitud: SolicitudGemini } | { ok: false; estado: number; codigo: string; mensaje: string } {
  const contextoIA = construirContextoIA(contexto)
  const textoContexto = JSON.stringify(contextoIA)
  if (new TextEncoder().encode(textoContexto).byteLength > MAX_BYTES_CONTEXTO) {
    return {
      ok: false,
      estado: 413,
      codigo: 'CONTEXTO_DEMASIADO_GRANDE',
      mensaje:
        'El expediente contiene demasiada información estructurada para analizarla de una vez. Reduce las actuaciones o los textos e inténtalo de nuevo.',
    }
  }
  return {
    ok: true,
    solicitud: {
      modelo,
      cuerpo: {
        systemInstruction: { parts: [{ text: INSTRUCCION_SISTEMA }] },
        contents: [{ role: 'user', parts: [{ text: textoContexto }] }],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 3072,
          responseMimeType: 'application/json',
        },
      },
    },
  }
}

function extraerTextoGemini(
  cuerpo: unknown,
): { ok: true; texto: string } | { ok: false; codigo: string; mensaje: string } {
  if (!esObjeto(cuerpo)) {
    return {
      ok: false,
      codigo: 'RESPUESTA_INVALIDA',
      mensaje: 'La IA devolvió una respuesta que no se pudo interpretar.',
    }
  }
  const candidatos = cuerpo.candidates
  if (!Array.isArray(candidatos) || candidatos.length === 0) {
    return {
      ok: false,
      codigo: 'RESPUESTA_BLOQUEADA',
      mensaje: 'La IA no devolvió una respuesta utilizable. Vuelve a intentarlo.',
    }
  }
  const candidato = candidatos[0]
  if (!esObjeto(candidato)) {
    return {
      ok: false,
      codigo: 'RESPUESTA_INVALIDA',
      mensaje: 'La IA devolvió una respuesta que no se pudo interpretar.',
    }
  }
  if (
    typeof candidato.finishReason === 'string' &&
    candidato.finishReason !== 'STOP' &&
    candidato.finishReason !== 'MAX_TOKENS'
  ) {
    return {
      ok: false,
      codigo: 'RESPUESTA_BLOQUEADA',
      mensaje: 'La IA no pudo completar el análisis. Vuelve a intentarlo.',
    }
  }
  const contenido = candidato.content
  if (!esObjeto(contenido) || !Array.isArray(contenido.parts)) {
    return {
      ok: false,
      codigo: 'RESPUESTA_INVALIDA',
      mensaje: 'La IA devolvió una respuesta que no se pudo interpretar.',
    }
  }
  const textoRespuesta = contenido.parts
    .filter((parte) => esObjeto(parte) && parte.thought !== true && typeof parte.text === 'string')
    .map((parte) => (parte as { text: string }).text)
    .join('')
    .trim()
  if (!textoRespuesta) {
    return {
      ok: false,
      codigo: 'RESPUESTA_INVALIDA',
      mensaje: 'La IA devolvió una respuesta vacía. Vuelve a intentarlo.',
    }
  }
  return { ok: true, texto: textoRespuesta }
}

function extraerJson(textoRespuesta: string): unknown {
  let limpio = textoRespuesta.trim()
  if (limpio.startsWith('```')) {
    limpio = limpio
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim()
  }
  try {
    return JSON.parse(limpio)
  } catch {
    const inicio = limpio.indexOf('{')
    const fin = limpio.lastIndexOf('}')
    if (inicio >= 0 && fin > inicio) {
      try {
        return JSON.parse(limpio.slice(inicio, fin + 1))
      } catch {
        return null
      }
    }
    return null
  }
}

function contieneFechaNoPermitida(valor: string, permitidas: Set<string>): boolean {
  return fechasEnTexto(valor).some((fecha) => !permitidas.has(fecha))
}

export type ResultadoParseoGemini =
  | { ok: true; salida: SalidaModelo; advertencias: string[] }
  | { ok: false; codigo: string; mensaje: string }

export function parsearRespuestaGemini(
  cuerpo: unknown,
  fechasPermitidas: Set<string>,
): ResultadoParseoGemini {
  const extraido = extraerTextoGemini(cuerpo)
  if (!extraido.ok) return extraido

  const analizado = extraerJson(extraido.texto)
  if (!esObjeto(analizado)) {
    return {
      ok: false,
      codigo: 'RESPUESTA_INVALIDA',
      mensaje: 'La IA devolvió una respuesta que no se pudo interpretar. Vuelve a intentarlo.',
    }
  }

  const resumen = texto(analizado.resumen)
  if (!resumen) {
    return {
      ok: false,
      codigo: 'RESPUESTA_INVALIDA',
      mensaje: 'La IA devolvió un análisis incompleto. Vuelve a intentarlo.',
    }
  }
  if (contieneFechaNoPermitida(resumen, fechasPermitidas)) {
    return {
      ok: false,
      codigo: 'RESPUESTA_INVALIDA',
      mensaje: 'La IA incluyó fechas que no constan en el expediente. Vuelve a intentarlo.',
    }
  }

  if (!Array.isArray(analizado.fechasImportantes)) {
    return {
      ok: false,
      codigo: 'RESPUESTA_INVALIDA',
      mensaje: 'La IA devolvió un análisis incompleto. Vuelve a intentarlo.',
    }
  }
  const fechasImportantes: FechaImportanteAnalisis[] = []
  let fechasDescartadas = 0
  for (const elemento of analizado.fechasImportantes) {
    if (!esObjeto(elemento)) {
      return {
        ok: false,
        codigo: 'RESPUESTA_INVALIDA',
        mensaje: 'La IA devolvió un análisis incompleto. Vuelve a intentarlo.',
      }
    }
    const fecha = texto(elemento.fecha)
    const descripcion = texto(elemento.descripcion)
    const origen = texto(elemento.origen)
    const fechaNormalizada = fechaValida(
      Number(fecha.slice(0, 4)),
      Number(fecha.slice(5, 7)),
      Number(fecha.slice(8, 10)),
    )
    if (!fechaNormalizada || !fechasPermitidas.has(fechaNormalizada)) {
      fechasDescartadas += 1
      continue
    }
    if (!descripcion || !origen) {
      return {
        ok: false,
        codigo: 'RESPUESTA_INVALIDA',
        mensaje: 'La IA devolvió un análisis incompleto. Vuelve a intentarlo.',
      }
    }
    if (
      contieneFechaNoPermitida(descripcion, fechasPermitidas) ||
      contieneFechaNoPermitida(origen, fechasPermitidas)
    ) {
      return {
        ok: false,
        codigo: 'RESPUESTA_INVALIDA',
        mensaje: 'La IA incluyó fechas que no constan en el expediente. Vuelve a intentarlo.',
      }
    }
    if (
      !fechasImportantes.some(
        (item) =>
          item.fecha === fechaNormalizada &&
          item.descripcion.toLowerCase() === descripcion.toLowerCase(),
      )
    ) {
      fechasImportantes.push({
        fecha: fechaNormalizada,
        descripcion: limitarTexto(descripcion, 500),
        origen: limitarTexto(origen, 300),
      })
    }
  }

  if (!Array.isArray(analizado.proximasActuacionesSugeridas)) {
    return {
      ok: false,
      codigo: 'RESPUESTA_INVALIDA',
      mensaje: 'La IA devolvió un análisis incompleto. Vuelve a intentarlo.',
    }
  }
  const proximasActuacionesSugeridas: SugerenciaAnalisis[] = []
  for (const elemento of analizado.proximasActuacionesSugeridas) {
    if (!esObjeto(elemento)) {
      return {
        ok: false,
        codigo: 'RESPUESTA_INVALIDA',
        mensaje: 'La IA devolvió un análisis incompleto. Vuelve a intentarlo.',
      }
    }
    const sugerencia = texto(elemento.sugerencia)
    const motivo = texto(elemento.motivo)
    if (!sugerencia || !motivo) {
      return {
        ok: false,
        codigo: 'RESPUESTA_INVALIDA',
        mensaje: 'La IA devolvió un análisis incompleto. Vuelve a intentarlo.',
      }
    }
    if (
      contieneFechaNoPermitida(sugerencia, fechasPermitidas) ||
      contieneFechaNoPermitida(motivo, fechasPermitidas)
    ) {
      return {
        ok: false,
        codigo: 'RESPUESTA_INVALIDA',
        mensaje: 'La IA incluyó fechas que no constan en el expediente. Vuelve a intentarlo.',
      }
    }
    const prioridad = PRIORIDADES_VALIDAS.includes(elemento.prioridad as PrioridadSugerencia)
      ? (elemento.prioridad as PrioridadSugerencia)
      : 'media'
    proximasActuacionesSugeridas.push({
      sugerencia: limitarTexto(sugerencia, 1000),
      motivo: limitarTexto(motivo, 1000),
      prioridad,
    })
  }

  if (!Array.isArray(analizado.informacionFaltante)) {
    return {
      ok: false,
      codigo: 'RESPUESTA_INVALIDA',
      mensaje: 'La IA devolvió un análisis incompleto. Vuelve a intentarlo.',
    }
  }
  const informacionFaltante: string[] = []
  for (const elemento of analizado.informacionFaltante) {
    if (typeof elemento !== 'string') {
      return {
        ok: false,
        codigo: 'RESPUESTA_INVALIDA',
        mensaje: 'La IA devolvió un análisis incompleto. Vuelve a intentarlo.',
      }
    }
    const limpio = elemento.trim()
    if (!limpio) continue
    if (contieneFechaNoPermitida(limpio, fechasPermitidas)) {
      return {
        ok: false,
        codigo: 'RESPUESTA_INVALIDA',
        mensaje: 'La IA incluyó fechas que no constan en el expediente. Vuelve a intentarlo.',
      }
    }
    if (!informacionFaltante.some((item) => item.toLowerCase() === limpio.toLowerCase())) {
      informacionFaltante.push(limitarTexto(limpio, 500))
    }
  }

  const advertencias: string[] = []
  if (fechasDescartadas > 0) {
    advertencias.push(
      `Se han descartado ${fechasDescartadas} fecha${fechasDescartadas === 1 ? '' : 's'} propuesta${fechasDescartadas === 1 ? '' : 's'} por la IA que no constaba${fechasDescartadas === 1 ? '' : 'n'} en los datos del expediente.`,
    )
  }

  return {
    ok: true,
    salida: {
      resumen: limitarTexto(resumen, 4000),
      fechasImportantes: fechasImportantes.slice(0, 50),
      proximasActuacionesSugeridas: proximasActuacionesSugeridas.slice(0, 20),
      informacionFaltante: informacionFaltante.slice(0, 30),
    },
    advertencias,
  }
}

function construirPartes(contexto: ExpedienteContexto): ParteAnalisis[] {
  if (!contexto.cliente) return []
  const cliente = contexto.cliente
  const datos: DatoParteAnalisis[] = []
  const agregar = (etiqueta: string, valor: string | null | undefined): void => {
    if (valor && valor.trim()) datos.push({ etiqueta, valor: valor.trim() })
  }
  agregar('Tipo de cliente', ETIQUETAS_CLIENTE_TIPO[cliente.tipo] ?? cliente.tipo)
  agregar('NIF / CIF', cliente.nif)
  agregar('Email', cliente.email)
  agregar('Teléfono', cliente.telefono)
  agregar('Ciudad', cliente.ciudad)
  agregar('Estado', ETIQUETAS_CLIENTE_ESTADO[cliente.estado] ?? cliente.estado)
  const fechaAlta = formatearFechaHumana(cliente.fechaAlta)
  if (fechaAlta) datos.push({ etiqueta: 'Fecha de alta', valor: fechaAlta })
  return [
    {
      nombre: cliente.nombre,
      rol: 'Cliente',
      datosRelevantes: datos,
    },
  ]
}

export function construirAnalisisFinal(
  salida: SalidaModelo,
  contexto: ExpedienteContexto,
  opciones: { modelo: string; advertencias?: string[]; ahora?: Date },
): AnalisisExpedienteIA {
  const advertencias = [...(opciones.advertencias ?? [])]
  const informacionFaltante = [...salida.informacionFaltante]
  if (contexto.actuaciones.length === 0) {
    const avisoSinActuaciones = 'No constan actuaciones registradas en el expediente.'
    if (!informacionFaltante.some((item) => item.toLowerCase() === avisoSinActuaciones.toLowerCase())) {
      informacionFaltante.push(avisoSinActuaciones)
    }
  }
  return {
    resumen: salida.resumen,
    partes: construirPartes(contexto),
    fechasImportantes: salida.fechasImportantes,
    actuacionesRealizadas: [...contexto.actuaciones]
      .sort((a, b) => new Date(a.inicio).getTime() - new Date(b.inicio).getTime())
      .map((actuacion) => ({
        id: actuacion.id,
        titulo: actuacion.titulo,
        tipo: actuacion.tipo,
        inicio: actuacion.inicio,
        todoElDia: actuacion.todoElDia,
        lugar: actuacion.lugar,
        descripcion: actuacion.descripcion,
      })),
    proximasActuacionesSugeridas: salida.proximasActuacionesSugeridas,
    informacionFaltante,
    advertencias,
    aviso: `${AVISO_ANALISIS_IA} ${AVISO_LIMITES_IA}`,
    modelo: opciones.modelo,
    generadoEn: (opciones.ahora ?? new Date()).toISOString(),
  }
}

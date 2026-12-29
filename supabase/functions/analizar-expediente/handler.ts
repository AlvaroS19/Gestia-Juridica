import {
  MAX_ACTUACIONES,
  MAX_BYTES_SOLICITUD,
  construirAnalisisFinal,
  evaluarSuficienciaContexto,
  recolectarFechasPermitidas,
  validarSolicitudAnalisis,
  type ExpedienteContexto,
} from '../_shared/analisisExpediente.ts'
import {
  MAX_COMPROBACIONES,
  MODELO_GROQ,
  construirDatosIA,
  construirSolicitudIA,
  daPorRealizadaUnaFutura,
  resumenDeReserva,
  detectarAnomalias,
  listarComprobaciones,
  listarFechas,
  parsearSalidaIA,
  type SolicitudIA,
} from '../_shared/analisisGroq.ts'

export const CABECERAS_CORS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Max-Age': '86400',
}

export interface UsuarioAutenticado {
  id: string
}

export type ResultadoCargaContexto =
  | { ok: true; contexto: ExpedienteContexto }
  | { ok: false; motivo: 'no_encontrado' | 'demasiados_datos' | 'error' }

export type MotivoErrorIA =
  | 'no_configurada'
  | 'cuota'
  | 'autenticacion'
  | 'modelo'
  | 'demasiado_grande'
  | 'tiempo_agotado'
  | 'red'
  | 'proveedor'
  | 'respuesta_invalida'

export type ResultadoLlamadaIA =
  | { ok: true; texto: string }
  | { ok: false; motivo: MotivoErrorIA }

export interface DependenciasAnalisisExpediente {
  autenticar: (token: string) => Promise<UsuarioAutenticado | null>
  cargarContexto: (
    expedienteId: string,
    usuarioId: string,
    token: string,
  ) => Promise<ResultadoCargaContexto>
  llamarModelo: (solicitud: SolicitudIA) => Promise<ResultadoLlamadaIA>
  ahora?: () => Date
}

function respuestaJson(cuerpo: unknown, estado = 200): Response {
  return new Response(JSON.stringify(cuerpo), {
    status: estado,
    headers: {
      ...CABECERAS_CORS,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}

function respuestaError(estado: number, codigo: string, mensaje: string): Response {
  return respuestaJson({ error: { codigo, mensaje } }, estado)
}

function errorProveedor(motivo: MotivoErrorIA): Response {
  switch (motivo) {
    case 'no_configurada':
      return respuestaError(
        503,
        'IA_NO_CONFIGURADA',
        'El asistente de IA no está configurado. Añade el secreto GROQ_API_KEY a la Edge Function.',
      )
    case 'cuota':
      return respuestaError(
        429,
        'CUOTA_AGOTADA',
        'El proveedor de IA ha alcanzado el límite de uso. Espera unos minutos y vuelve a intentarlo.',
      )
    case 'autenticacion':
      return respuestaError(
        503,
        'PROVEEDOR_NO_DISPONIBLE',
        'No se pudo autenticar con el proveedor de IA. Revisa la configuración del secreto GROQ_API_KEY.',
      )
    case 'modelo':
      return respuestaError(
        503,
        'MODELO_NO_DISPONIBLE',
        'El modelo de IA configurado no está disponible.',
      )
    case 'demasiado_grande':
      return respuestaError(
        413,
        'CONTEXTO_DEMASIADO_GRANDE',
        'El expediente contiene demasiada información para analizarla de una vez.',
      )
    case 'tiempo_agotado':
      return respuestaError(
        504,
        'TIEMPO_AGOTADO',
        'El proveedor de IA tardó demasiado en responder. Vuelve a intentarlo.',
      )
    case 'respuesta_invalida':
      return respuestaError(
        502,
        'RESPUESTA_INVALIDA',
        'El proveedor de IA devolvió una respuesta que no se pudo interpretar. Vuelve a intentarlo.',
      )
    case 'red':
    case 'proveedor':
      return respuestaError(
        502,
        'PROVEEDOR_NO_DISPONIBLE',
        'No se pudo obtener el análisis del proveedor de IA. Vuelve a intentarlo en unos minutos.',
      )
  }
}

export function crearManejadorAnalisisExpediente(
  dependencias: DependenciasAnalisisExpediente,
): (peticion: Request) => Promise<Response> {
  return async (peticion: Request): Promise<Response> => {
    if (peticion.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CABECERAS_CORS })
    }
    if (peticion.method !== 'POST') {
      return new Response(
        JSON.stringify({
          error: { codigo: 'METODO_NO_PERMITIDO', mensaje: 'Usa el método POST.' },
        }),
        {
          status: 405,
          headers: {
            ...CABECERAS_CORS,
            Allow: 'POST, OPTIONS',
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          },
        },
      )
    }

    const autorizacion = peticion.headers.get('Authorization') ?? ''
    const coincidencia = /^Bearer\s+(.+)$/i.exec(autorizacion)
    const token = coincidencia?.[1]?.trim() ?? ''
    if (!token) {
      return respuestaError(
        401,
        'NO_AUTENTICADO',
        'Necesitas una sesión válida para usar el asistente de IA.',
      )
    }

    let usuario: UsuarioAutenticado | null
    try {
      usuario = await dependencias.autenticar(token)
    } catch {
      return respuestaError(
        503,
        'SESION_NO_VERIFICABLE',
        'No se pudo verificar la sesión. Inténtalo de nuevo.',
      )
    }
    if (!usuario) {
      return respuestaError(
        401,
        'NO_AUTENTICADO',
        'La sesión no es válida o ha caducado. Vuelve a iniciar sesión.',
      )
    }

    const contentLength = Number(peticion.headers.get('content-length') ?? '')
    if (Number.isFinite(contentLength) && contentLength > MAX_BYTES_SOLICITUD) {
      return respuestaError(
        413,
        'SOLICITUD_DEMASIADO_GRANDE',
        'La solicitud supera el tamaño permitido.',
      )
    }

    let cuerpoCrudo: string
    try {
      cuerpoCrudo = await peticion.text()
    } catch {
      return respuestaError(400, 'SOLICITUD_INVALIDA', 'No se pudo leer la solicitud.')
    }

    const solicitudValida = validarSolicitudAnalisis(cuerpoCrudo)
    if (!solicitudValida.ok) {
      return respuestaError(
        solicitudValida.estado,
        solicitudValida.codigo,
        solicitudValida.mensaje,
      )
    }

    let resultadoContexto: ResultadoCargaContexto
    try {
      resultadoContexto = await dependencias.cargarContexto(
        solicitudValida.expedienteId,
        usuario.id,
        token,
      )
    } catch {
      return respuestaError(
        500,
        'ERROR_INTERNO',
        'No se pudo cargar el expediente. Inténtalo de nuevo.',
      )
    }

    if (!resultadoContexto.ok) {
      if (resultadoContexto.motivo === 'no_encontrado') {
        return respuestaError(
          404,
          'EXPEDIENTE_NO_ENCONTRADO',
          'El expediente no existe o no tienes acceso a él.',
        )
      }
      if (resultadoContexto.motivo === 'demasiados_datos') {
        return respuestaError(
          413,
          'DEMASIADAS_ACTUACIONES',
          'El expediente tiene demasiadas actuaciones para analizarlo de una vez.',
        )
      }
      return respuestaError(
        500,
        'ERROR_INTERNO',
        'No se pudo cargar el expediente. Inténtalo de nuevo.',
      )
    }

    const contexto = resultadoContexto.contexto
    if (contexto.actuaciones.length > MAX_ACTUACIONES) {
      return respuestaError(
        413,
        'DEMASIADAS_ACTUACIONES',
        'El expediente tiene demasiadas actuaciones para analizarlo de una vez.',
      )
    }

    const suficiencia = evaluarSuficienciaContexto(contexto)
    if (!suficiencia.suficiente) {
      return respuestaError(
        422,
        'INFORMACION_INSUFICIENTE',
        `El expediente no tiene información suficiente para el análisis. Falta: ${suficiencia.faltan.join(', ')}.`,
      )
    }

    const ahora = dependencias.ahora?.() ?? new Date()
    const solicitud = construirSolicitudIA(contexto, ahora)
    if (!solicitud.ok) {
      return respuestaError(solicitud.estado, solicitud.codigo, solicitud.mensaje)
    }

    let resultado: ResultadoLlamadaIA
    try {
      resultado = await dependencias.llamarModelo(solicitud.solicitud)
    } catch {
      return errorProveedor('proveedor')
    }
    if (!resultado.ok) {
      return errorProveedor(resultado.motivo)
    }

    const datos = construirDatosIA(contexto, ahora)
    const anomalias = detectarAnomalias(datos)
    const parseo = parsearSalidaIA(resultado.texto, recolectarFechasPermitidas(contexto), anomalias)
    if (!parseo.ok) {
      return respuestaError(502, parseo.codigo, parseo.mensaje)
    }

    const comprobaciones = listarComprobaciones(datos)
    const advertencias = [...new Set(anomalias.map((anomalia) => anomalia.texto))]
    if (comprobaciones.length > MAX_COMPROBACIONES) {
      advertencias.push(
        `Se muestran ${MAX_COMPROBACIONES} de ${comprobaciones.length} comprobaciones de vistas y plazos.`,
      )
    }

    let resumen = parseo.resumen
    if (daPorRealizadaUnaFutura(resumen, datos)) {
      resumen = resumenDeReserva(datos)
      advertencias.push(
        'El resumen de la IA se ha sustituido porque daba por realizada una actuación con fecha futura.',
      )
    }

    const analisis = construirAnalisisFinal(
      {
        resumen,
        fechasImportantes: listarFechas(datos),
        proximasActuacionesSugeridas: comprobaciones.slice(0, MAX_COMPROBACIONES),
        informacionFaltante: parseo.informacionFaltante,
      },
      contexto,
      { modelo: MODELO_GROQ, advertencias, ahora },
    )
    return respuestaJson(analisis, 200)
  }
}

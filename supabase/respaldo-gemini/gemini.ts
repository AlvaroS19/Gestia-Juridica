import type { SolicitudGemini } from '../_shared/analisisExpediente.ts'
import type { MotivoErrorGemini, ResultadoLlamadaGemini } from './handler.ts'

/** Plazo único para todos los intentos y esperas de una llamada. */
export const PLAZO_TOTAL_MS = 60_000
/** Tiempo mínimo que debe quedar para iniciar un reintento. */
export const MARGEN_MINIMO_INTENTO_MS = 10_000
/** Una espera base por reintento: su longitud fija el máximo de reintentos. */
export const ESPERAS_BASE_MS = [1_000, 2_000]
export const VARIACION_MAXIMA_MS = 500

const ESTADOS_REINTENTABLES = new Set([500, 502, 503, 504])

type FaseLlamadaGemini =
  | 'configuracion'
  | 'espera_cabeceras'
  | 'lectura_cuerpo'
  | 'respuesta_http'
  | 'completado'

export interface OpcionesGemini {
  apiKey: string
  origenModelo: string
  fetch?: typeof fetch
  /** Reloj monótono en milisegundos, para medir el plazo. */
  ahora?: () => number
  /** Fecha actual en milisegundos, para Retry-After en formato de fecha. */
  fechaActual?: () => number
  /** Programa una tarea y devuelve la función que la cancela. */
  programar?: (tarea: () => void, ms: number) => () => void
  esperar?: (ms: number) => Promise<void>
  aleatorio?: () => number
}

interface ResultadoIntento {
  resultado: ResultadoLlamadaGemini
  fase: FaseLlamadaGemini
  statusHttp: number | null
  requestId: string | null
  retryAfter: string | null
  msCabeceras: number | null
  msCuerpo: number | null
}

/**
 * Descripción fija según el resultado. Nunca se usa el texto del proveedor,
 * porque podría citar datos del expediente.
 */
function describir(motivo: MotivoErrorGemini | 'ok', statusHttp: number | null): string {
  if (motivo === 'ok') return 'Respuesta recibida'
  if (motivo === 'no_configurada') return 'Falta la clave del proveedor'
  if (motivo === 'tiempo_agotado') return 'Tiempo de espera agotado'
  if (motivo === 'red') return 'Fallo de red'
  if (motivo === 'respuesta_invalida') return 'Respuesta no interpretable'
  if (motivo === 'cuota') return 'Cuota o límite de uso alcanzado'
  if (motivo === 'autenticacion') return 'Autenticación rechazada'
  if (motivo === 'modelo') return 'Modelo no disponible'
  if (statusHttp === 503) return 'Servicio del proveedor no disponible'
  if (statusHttp !== null && statusHttp >= 500) return 'Error del servidor del proveedor'
  return 'Solicitud rechazada por el proveedor'
}

function leerRequestId(cabeceras: Headers): string | null {
  const valor = cabeceras.get('x-goog-request-id')?.trim() ?? ''
  return /^[A-Za-z0-9._:+/=-]{1,128}$/.test(valor) ? valor : null
}

/** Admite segundos o fecha HTTP. Devuelve null si falta o no se entiende. */
function leerRetryAfterMs(valor: string | null, fechaActual: number): number | null {
  const texto = valor?.trim() ?? ''
  if (!texto) return null
  if (/^\d+$/.test(texto)) return Number(texto) * 1_000
  if (!/[A-Za-z]/.test(texto)) return null
  const fecha = Date.parse(texto)
  return Number.isNaN(fecha) ? null : Math.max(0, fecha - fechaActual)
}

export async function llamarGemini(
  solicitud: SolicitudGemini,
  opciones: OpcionesGemini,
): Promise<ResultadoLlamadaGemini> {
  const {
    apiKey,
    origenModelo,
    fetch: pedir = fetch,
    ahora = () => performance.now(),
    fechaActual = () => Date.now(),
    programar = (tarea: () => void, ms: number) => {
      const id = setTimeout(tarea, ms)
      return () => clearTimeout(id)
    },
    esperar = (ms: number) => new Promise<void>((resolver) => setTimeout(resolver, ms)),
    aleatorio = Math.random,
  } = opciones

  const inicio = ahora()
  const restante = () => PLAZO_TOTAL_MS - (ahora() - inicio)
  const controlador = new AbortController()
  let temporizadorDisparado = false

  function registrar(
    intento: number,
    datos: ResultadoIntento,
    msIntento: number,
    reintentoEnMs: number | null,
  ) {
    const motivo = datos.resultado.ok ? 'ok' : datos.resultado.motivo
    const redondear = (ms: number | null) => (ms === null ? null : Math.round(ms))
    console.info(
      JSON.stringify({
        evento: 'gemini_llamada',
        modelo: solicitud.modelo,
        origenModelo,
        intento,
        fase: datos.fase,
        ok: datos.resultado.ok,
        motivo,
        statusHttp: datos.statusHttp,
        requestId: datos.requestId,
        descripcion: describir(motivo, datos.statusHttp),
        abortadoPorTemporizador: temporizadorDisparado,
        reintentoEnMs,
        duracionCabecerasMs: redondear(datos.msCabeceras),
        duracionCuerpoMs: redondear(datos.msCuerpo),
        duracionIntentoMs: Math.round(msIntento),
        duracionTotalMs: Math.round(ahora() - inicio),
      }),
    )
  }

  async function intentar(): Promise<ResultadoIntento> {
    const inicioIntento = ahora()
    const datos: Omit<ResultadoIntento, 'resultado'> = {
      fase: 'espera_cabeceras',
      statusHttp: null,
      requestId: null,
      retryAfter: null,
      msCabeceras: null,
      msCuerpo: null,
    }
    const fallo = (motivo: MotivoErrorGemini): ResultadoIntento => ({
      ...datos,
      resultado: { ok: false, motivo },
    })
    const abortado = (error: unknown) =>
      controlador.signal.aborted || (error instanceof Error && error.name === 'AbortError')

    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(solicitud.modelo)}:generateContent`
      const respuesta = await pedir(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(solicitud.cuerpo),
        signal: controlador.signal,
      })
      datos.msCabeceras = ahora() - inicioIntento
      datos.statusHttp = respuesta.status
      datos.requestId = leerRequestId(respuesta.headers)
      datos.retryAfter = respuesta.headers.get('retry-after')

      if (!respuesta.ok) {
        datos.fase = 'respuesta_http'
        if (respuesta.status === 429) return fallo('cuota')
        if (respuesta.status === 404) return fallo('modelo')
        if (respuesta.status === 401 || respuesta.status === 403) return fallo('autenticacion')
        if (respuesta.status === 408) return fallo('tiempo_agotado')
        if (respuesta.status === 400) {
          let detalle = ''
          datos.fase = 'lectura_cuerpo'
          const inicioCuerpo = ahora()
          try {
            detalle = await respuesta.text()
            datos.fase = 'respuesta_http'
          } catch {
            detalle = ''
          } finally {
            datos.msCuerpo = ahora() - inicioCuerpo
          }
          if (/API key not valid|API_KEY_INVALID|invalid api key/i.test(detalle)) {
            return fallo('autenticacion')
          }
          return fallo('proveedor')
        }
        // El cuerpo del error no se lee: se descarta para liberar la conexión.
        respuesta.body?.cancel().catch(() => {})
        return fallo('proveedor')
      }

      datos.fase = 'lectura_cuerpo'
      const inicioCuerpo = ahora()
      try {
        const cuerpo = await respuesta.json()
        datos.msCuerpo = ahora() - inicioCuerpo
        datos.fase = 'completado'
        return { ...datos, resultado: { ok: true, cuerpo } }
      } catch (error) {
        datos.msCuerpo = ahora() - inicioCuerpo
        return fallo(abortado(error) ? 'tiempo_agotado' : 'respuesta_invalida')
      }
    } catch (error) {
      return fallo(abortado(error) ? 'tiempo_agotado' : 'red')
    }
  }

  if (!apiKey) {
    const sinClave: ResultadoIntento = {
      resultado: { ok: false, motivo: 'no_configurada' },
      fase: 'configuracion',
      statusHttp: null,
      requestId: null,
      retryAfter: null,
      msCabeceras: null,
      msCuerpo: null,
    }
    registrar(0, sinClave, 0, null)
    return sinClave.resultado
  }

  const cancelarTemporizador = programar(() => {
    temporizadorDisparado = true
    controlador.abort()
  }, PLAZO_TOTAL_MS)

  try {
    for (let intento = 1; ; intento += 1) {
      const inicioIntento = ahora()
      const datos = await intentar()
      const msIntento = ahora() - inicioIntento

      let espera: number | null = null
      const esperaBase = ESPERAS_BASE_MS[intento - 1]
      if (
        !datos.resultado.ok &&
        datos.statusHttp !== null &&
        ESTADOS_REINTENTABLES.has(datos.statusHttp) &&
        esperaBase !== undefined
      ) {
        const progresiva = esperaBase + Math.floor(aleatorio() * VARIACION_MAXIMA_MS)
        const pedida = leerRetryAfterMs(datos.retryAfter, fechaActual()) ?? 0
        const propuesta = Math.max(progresiva, pedida)
        // Retry-After no se acorta: si no cabe en el plazo, no se reintenta.
        if (restante() - propuesta >= MARGEN_MINIMO_INTENTO_MS) espera = propuesta
      }

      registrar(intento, datos, msIntento, espera)
      if (espera === null) return datos.resultado

      await esperar(espera)
      // La espera real puede alargarse: se comprueba de nuevo antes de pedir.
      if (controlador.signal.aborted || restante() < MARGEN_MINIMO_INTENTO_MS) {
        return datos.resultado
      }
    }
  } finally {
    cancelarTemporizador()
  }
}

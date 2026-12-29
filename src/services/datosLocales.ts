import type { Cliente, Documento, EventoAgenda, Expediente } from '../types'
import { clientesMock } from './mock/clientes.data'
import { expedientesMock } from './mock/expedientes.data'
import { documentosMock } from './mock/documentos.data'
import { agendaMock } from './mock/agenda.data'

export const CLAVE_ALMACEN_LOCAL = 'gestia-juridica:datos:v1'
export const VERSION_DATOS_LOCAL = 1

export interface DatosPersistidosLocales {
  version: number
  clientes: Cliente[]
  expedientes: Expediente[]
  documentos: Documento[]
  eventos: EventoAgenda[]
}

export interface InstantaneaDatosLocales {
  clientes: Cliente[]
  expedientes: Expediente[]
  documentos: Documento[]
  eventos: EventoAgenda[]
  origen: 'localStorage' | 'demo'
  aviso: string | null
}

function clonar<T>(valor: T): T {
  return JSON.parse(JSON.stringify(valor)) as T
}

export function datosLocalesMock(): DatosPersistidosLocales {
  return {
    version: VERSION_DATOS_LOCAL,
    clientes: clonar(clientesMock),
    expedientes: clonar(expedientesMock),
    documentos: clonar(documentosMock),
    eventos: clonar(agendaMock),
  }
}

function esListaDeObjetos(valor: unknown): valor is Record<string, unknown>[] {
  return Array.isArray(valor) && valor.every((item) => typeof item === 'object' && item !== null)
}

export function leerDatosLocales(): {
  datos: DatosPersistidosLocales | null
  error: string | null
} {
  if (typeof localStorage === 'undefined') return { datos: null, error: null }
  try {
    const crudo = localStorage.getItem(CLAVE_ALMACEN_LOCAL)
    if (!crudo) return { datos: null, error: null }
    const guardado: unknown = JSON.parse(crudo)
    if (typeof guardado !== 'object' || guardado === null) {
      throw new Error('Formato de datos no válido')
    }
    const registro = guardado as Record<string, unknown>
    if (
      registro.version !== VERSION_DATOS_LOCAL ||
      !esListaDeObjetos(registro.clientes) ||
      !esListaDeObjetos(registro.expedientes) ||
      !esListaDeObjetos(registro.documentos) ||
      !esListaDeObjetos(registro.eventos)
    ) {
      throw new Error('Versión o estructura de datos no válida')
    }
    return { datos: registro as unknown as DatosPersistidosLocales, error: null }
  } catch {
    return {
      datos: null,
      error:
        'No se pudieron leer los datos guardados en este navegador. Se han restaurado los datos de ejemplo.',
    }
  }
}

export function guardarDatosLocales(datos: DatosPersistidosLocales): void {
  localStorage.setItem(CLAVE_ALMACEN_LOCAL, JSON.stringify(datos))
}

export function leerInstantaneaLocal(): InstantaneaDatosLocales {
  const lectura = leerDatosLocales()
  if (lectura.datos) {
    return {
      clientes: clonar(lectura.datos.clientes),
      expedientes: clonar(lectura.datos.expedientes),
      documentos: clonar(lectura.datos.documentos),
      eventos: clonar(lectura.datos.eventos),
      origen: 'localStorage',
      aviso: null,
    }
  }
  const base = datosLocalesMock()
  return {
    clientes: base.clientes,
    expedientes: base.expedientes,
    documentos: base.documentos,
    eventos: base.eventos,
    origen: 'demo',
    aviso: lectura.error,
  }
}

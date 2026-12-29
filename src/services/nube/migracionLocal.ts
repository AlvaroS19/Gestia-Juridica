import type { DatosPersistidosLocales } from '../datosLocales'
import { obtenerArchivo } from '../archivos'
import { MAX_BYTES_ARCHIVO, MIME_POR_FORMATO } from '../../utils/archivos'
import type { FilasNube, OpcionesLegacy } from './tipos'
import type {
  EntradaCliente,
  EntradaDocumento,
  EntradaEvento,
  EntradaExpediente,
} from './tipos'

export interface RepositorioMigracion {
  cargarFilas(): Promise<FilasNube>
  crearCliente(datos: EntradaCliente, opciones?: OpcionesLegacy): Promise<{ id: string }>
  crearExpediente(datos: EntradaExpediente, opciones?: OpcionesLegacy): Promise<{ id: string }>
  crearDocumento(datos: EntradaDocumento, opciones?: OpcionesLegacy): Promise<{ id: string }>
  adjuntarArchivoMigracion(
    documentoId: string,
    nombre: string,
    archivo: Blob,
    mimeType: string,
  ): Promise<unknown>
  crearEvento(datos: EntradaEvento, opciones?: OpcionesLegacy): Promise<{ id: string }>
}

export interface ResultadoMigracion {
  clientes: { creados: number; existentes: number }
  expedientes: { creados: number; existentes: number }
  documentos: { creados: number; existentes: number }
  eventos: { creados: number; existentes: number }
  archivosSubidos: number
  archivosNoDisponibles: number
  incidencias: string[]
  completa: boolean
}

export interface OpcionesMigracion {
  obtenerBlob?: (documentoId: string) => Promise<Blob | null>
}

function entradaCliente(local: DatosPersistidosLocales['clientes'][number]): EntradaCliente {
  return {
    nombre: local.nombre,
    tipo: local.tipo,
    nif: local.nif,
    email: local.email,
    telefono: local.telefono,
    ciudad: local.ciudad,
    estado: local.estado,
  }
}

function entradaExpediente(
  local: DatosPersistidosLocales['expedientes'][number],
  clienteId: string,
): EntradaExpediente {
  return {
    titulo: local.titulo,
    clienteId,
    materia: local.materia,
    juzgado: local.juzgado,
    estado: local.estado,
    responsable: local.responsable,
    fechaApertura: local.fechaApertura,
  }
}

function entradaEvento(
  local: DatosPersistidosLocales['eventos'][number],
  expedienteId: string | null,
): EntradaEvento {
  return {
    titulo: local.titulo,
    tipo: local.tipo,
    inicio: local.inicio,
    todoElDia: local.todoElDia,
    lugar: local.lugar,
    expedienteId,
    descripcion: local.descripcion,
  }
}

export async function migrarDatosLocales(
  repositorio: RepositorioMigracion,
  locales: DatosPersistidosLocales,
  opciones: OpcionesMigracion = {},
): Promise<ResultadoMigracion> {
  const obtenerBlob = opciones.obtenerBlob ?? obtenerArchivo
  const existentes = await repositorio.cargarFilas()
  const incidencias: string[] = []

  const clientesExistentes = new Map(
    existentes.clientes
      .filter((fila) => fila.legacy_id)
      .map((fila) => [fila.legacy_id as string, fila]),
  )
  const expedientesExistentes = new Map(
    existentes.expedientes
      .filter((fila) => fila.legacy_id)
      .map((fila) => [fila.legacy_id as string, fila]),
  )
  const documentosExistentes = new Map(
    existentes.documentos
      .filter((fila) => fila.legacy_id)
      .map((fila) => [fila.legacy_id as string, fila]),
  )
  const eventosExistentes = new Map(
    existentes.eventos
      .filter((fila) => fila.legacy_id)
      .map((fila) => [fila.legacy_id as string, fila]),
  )

  const resultado: ResultadoMigracion = {
    clientes: { creados: 0, existentes: 0 },
    expedientes: { creados: 0, existentes: 0 },
    documentos: { creados: 0, existentes: 0 },
    eventos: { creados: 0, existentes: 0 },
    archivosSubidos: 0,
    archivosNoDisponibles: 0,
    incidencias,
    completa: false,
  }

  const clienteRemotoPorLocal = new Map<string, string>()
  for (const local of locales.clientes) {
    const existente = clientesExistentes.get(local.id)
    if (existente) {
      clienteRemotoPorLocal.set(local.id, existente.id)
      resultado.clientes.existentes += 1
      continue
    }
    try {
      const fila = await repositorio.crearCliente(entradaCliente(local), {
        legacyId: local.id,
        fechaAlta: local.fechaAlta,
      })
      clienteRemotoPorLocal.set(local.id, fila.id)
      resultado.clientes.creados += 1
    } catch (error) {
      incidencias.push(
        `Cliente «${local.nombre}»: ${error instanceof Error ? error.message : 'no se pudo importar.'}`,
      )
    }
  }

  const expedienteRemotoPorLocal = new Map<string, string>()
  const expedienteRemotoPorReferencia = new Map<string, string>()
  for (const fila of existentes.expedientes) {
    expedienteRemotoPorReferencia.set(fila.referencia, fila.id)
  }
  for (const local of locales.expedientes) {
    const existente = expedientesExistentes.get(local.id)
    if (existente) {
      expedienteRemotoPorLocal.set(local.id, existente.id)
      expedienteRemotoPorReferencia.set(local.referencia, existente.id)
      resultado.expedientes.existentes += 1
      continue
    }
    const clienteId = clienteRemotoPorLocal.get(local.clienteId)
    if (!clienteId) {
      incidencias.push(
        `Expediente «${local.referencia}»: su cliente no está disponible en la cuenta; no se importó.`,
      )
      continue
    }
    try {
      const fila = await repositorio.crearExpediente(entradaExpediente(local, clienteId), {
        legacyId: local.id,
        referencia: local.referencia,
        fechaAlta: local.fechaApertura,
      })
      expedienteRemotoPorLocal.set(local.id, fila.id)
      expedienteRemotoPorReferencia.set(local.referencia, fila.id)
      resultado.expedientes.creados += 1
    } catch (error) {
      incidencias.push(
        `Expediente «${local.referencia}»: ${error instanceof Error ? error.message : 'no se pudo importar.'}`,
      )
    }
  }

  const documentoRemotoPorLocal = new Map<string, { id: string; archivoDisponible: boolean }>()
  for (const local of locales.documentos) {
    const existente = documentosExistentes.get(local.id)
    if (existente) {
      documentoRemotoPorLocal.set(local.id, {
        id: existente.id,
        archivoDisponible: existente.archivo_disponible,
      })
      resultado.documentos.existentes += 1
      continue
    }
    const expedienteId = expedienteRemotoPorReferencia.get(local.expedienteRef)
    if (!expedienteId) {
      incidencias.push(
        `Documento «${local.nombre}»: su expediente ${local.expedienteRef} no está disponible en la cuenta; no se importó.`,
      )
      continue
    }
    try {
      const fila = await repositorio.crearDocumento(
        {
          nombre: local.nombre,
          formato: local.formato,
          categoria: local.categoria,
          expedienteId,
          subidoPor: local.subidoPor,
          mimeType: local.mimeType,
          tamanoBytes: local.tamanoBytes,
          archivo: null,
        },
        { legacyId: local.id, fechaSubida: local.fechaSubida },
      )
      documentoRemotoPorLocal.set(local.id, { id: fila.id, archivoDisponible: false })
      resultado.documentos.creados += 1
    } catch (error) {
      incidencias.push(
        `Documento «${local.nombre}»: ${error instanceof Error ? error.message : 'no se pudo importar.'}`,
      )
    }
  }

  for (const local of locales.documentos) {
    const remoto = documentoRemotoPorLocal.get(local.id)
    if (!remoto) continue
    if (local.archivoDisponible !== true) {
      resultado.archivosNoDisponibles += 1
      continue
    }
    if (remoto.archivoDisponible) continue
    let archivo: Blob | null = null
    try {
      archivo = await obtenerBlob(local.id)
    } catch {
      archivo = null
    }
    if (!archivo) {
      resultado.archivosNoDisponibles += 1
      incidencias.push(
        `Documento «${local.nombre}»: no se encontró su archivo en este navegador; el registro se importó sin archivo.`,
      )
      continue
    }
    if (archivo.size > MAX_BYTES_ARCHIVO) {
      resultado.archivosNoDisponibles += 1
      incidencias.push(
        `Documento «${local.nombre}»: el archivo supera el máximo permitido; el registro se importó sin archivo.`,
      )
      continue
    }
    try {
      await repositorio.adjuntarArchivoMigracion(
        remoto.id,
        local.nombre,
        archivo,
        MIME_POR_FORMATO[local.formato],
      )
      remoto.archivoDisponible = true
      resultado.archivosSubidos += 1
    } catch (error) {
      incidencias.push(
        `Documento «${local.nombre}»: no se pudo subir el archivo; vuelve a intentar la importación. ${error instanceof Error ? error.message : ''}`.trim(),
      )
    }
  }

  for (const local of locales.eventos) {
    const existente = eventosExistentes.get(local.id)
    if (existente) {
      resultado.eventos.existentes += 1
      continue
    }
    let expedienteId: string | null = null
    if (local.expedienteRef) {
      expedienteId = expedienteRemotoPorReferencia.get(local.expedienteRef) ?? null
      if (!expedienteId) {
        incidencias.push(
          `Actuación «${local.titulo}»: su expediente ${local.expedienteRef} no está disponible en la cuenta; no se importó.`,
        )
        continue
      }
    }
    try {
      await repositorio.crearEvento(entradaEvento(local, expedienteId), { legacyId: local.id })
      resultado.eventos.creados += 1
    } catch (error) {
      incidencias.push(
        `Actuación «${local.titulo}»: ${error instanceof Error ? error.message : 'no se pudo importar.'}`,
      )
    }
  }

  resultado.completa = incidencias.length === 0
  return resultado
}

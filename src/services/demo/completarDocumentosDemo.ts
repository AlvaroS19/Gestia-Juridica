import type { Documento } from '../../types'
import {
  IDS_DOCUMENTOS_DEMO,
  generarArchivoDemo,
  type OpcionesGeneracionDemo,
} from './generadores'

export interface RepositorioAdjuntoDemo {
  adjuntarArchivoDocumento(
    documentoId: string,
    nombre: string,
    archivo: Blob,
    mimeType: string,
  ): Promise<unknown>
}

export interface ErrorDocumentoDemo {
  documentoId: string
  nombre: string
  mensaje: string
}

export interface ResumenDocumentosDemo {
  adjuntados: number
  omitidos: number
  errores: ErrorDocumentoDemo[]
}

export function esDocumentoDemo(documento: Documento): boolean {
  return Boolean(documento.legacyId && IDS_DOCUMENTOS_DEMO.has(documento.legacyId))
}

export function esDocumentoDemoPendiente(documento: Documento): boolean {
  return (
    esDocumentoDemo(documento) &&
    documento.archivoDisponible !== true &&
    !documento.storagePath
  )
}

export async function completarDocumentosDemo(
  documentos: ReadonlyArray<Documento>,
  repositorio: RepositorioAdjuntoDemo,
  opciones: OpcionesGeneracionDemo = {},
): Promise<ResumenDocumentosDemo> {
  const resumen: ResumenDocumentosDemo = {
    adjuntados: 0,
    omitidos: 0,
    errores: [],
  }

  for (const documento of documentos) {
    if (!esDocumentoDemo(documento)) continue
    if (documento.archivoDisponible === true || Boolean(documento.storagePath)) {
      resumen.omitidos += 1
      continue
    }
    try {
      const archivo = await generarArchivoDemo(documento, opciones)
      if (archivo.blob.size === 0) {
        throw new Error('El archivo generado está vacío.')
      }
      await repositorio.adjuntarArchivoDocumento(
        documento.id,
        documento.nombre,
        archivo.blob,
        archivo.mimeType,
      )
      resumen.adjuntados += 1
    } catch (error) {
      resumen.errores.push({
        documentoId: documento.id,
        nombre: documento.nombre,
        mensaje:
          error instanceof Error ? error.message : 'No se pudo generar o adjuntar el archivo.',
      })
    }
  }

  return resumen
}

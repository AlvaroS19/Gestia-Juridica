import type { DocumentoFormato } from '../types'

export const MAX_BYTES_ARCHIVO = 15 * 1024 * 1024

export const MIME_POR_FORMATO: Record<DocumentoFormato, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  jpg: 'image/jpeg',
}

export function formatoDesdeNombre(nombre: string): DocumentoFormato | null {
  const extension = nombre.split('.').pop()?.toLowerCase() ?? ''
  if (extension === 'pdf') return 'pdf'
  if (extension === 'docx') return 'docx'
  if (extension === 'xlsx') return 'xlsx'
  if (extension === 'jpg' || extension === 'jpeg') return 'jpg'
  return null
}

export function sanitizarNombreArchivo(nombre: string): string {
  const limpio = nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[._]+|[._]+$/g, '')
  return (limpio || 'archivo').slice(-120)
}

export function construirRutaArchivo(
  ownerId: string,
  documentoId: string,
  nombre: string,
  sufijo?: string,
): string {
  const archivo = sanitizarNombreArchivo(nombre)
  const componente = sufijo ? `${sanitizarNombreArchivo(sufijo)}-${archivo}` : archivo
  return `${ownerId}/${documentoId}/${componente}`
}

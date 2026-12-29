interface ErrorConDetalles {
  message?: unknown
  code?: unknown
}

export function mensajeErrorNube(error: unknown, fallback: string): string {
  const registro =
    typeof error === 'object' && error !== null ? (error as ErrorConDetalles) : {}
  const mensaje =
    typeof registro.message === 'string'
      ? registro.message
      : error instanceof Error
        ? error.message
        : ''
  const codigo = typeof registro.code === 'string' ? registro.code : ''

  if (/row-level security|permission denied|not authorized/i.test(mensaje) || codigo === '42501') {
    return 'No tienes permisos para realizar esta operación con tu cuenta.'
  }
  if (/duplicate key|unique constraint/i.test(mensaje) || codigo === '23505') {
    return 'Ya existe un registro con esos datos. Revisa los valores e inténtalo de nuevo.'
  }
  if (/violates foreign key/i.test(mensaje) || codigo === '23503') {
    return 'La operación entra en conflicto con otros datos relacionados.'
  }
  if (/failed to fetch|networkerror|load failed|fetch failed/i.test(mensaje)) {
    return 'No se pudo conectar con Supabase. Revisa tu conexión e inténtalo de nuevo.'
  }
  if (/bucket.*not found|object.*not found|not found/i.test(mensaje)) {
    return 'El archivo no está disponible en el almacenamiento de la cuenta. Puedes volver a subirlo desde Editar.'
  }
  if (/payload too large|exceeded the maximum allowed size/i.test(mensaje)) {
    return 'El archivo supera el tamaño máximo permitido por el almacenamiento.'
  }
  if (/invalid mime type|mime type.*not supported/i.test(mensaje)) {
    return 'El formato del archivo no está permitido por el almacenamiento.'
  }
  return mensaje ? `${fallback} (${mensaje})` : fallback
}

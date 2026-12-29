import type { User } from '@supabase/supabase-js'
import type { Usuario } from '../../types'

function textoMeta(meta: Record<string, unknown>, clave: string): string | null {
  const valor = meta[clave]
  return typeof valor === 'string' && valor.trim().length > 0 ? valor.trim() : null
}

function nombreDesdeEmail(email: string): string {
  const prefijo = email.split('@')[0] ?? ''
  const palabras = prefijo
    .split(/[._-]+/)
    .filter(Boolean)
    .map((palabra) => palabra.charAt(0).toUpperCase() + palabra.slice(1))
  return palabras.join(' ') || 'Usuario'
}

export function inicialesDe(nombre: string): string {
  const palabras = nombre.split(/\s+/).filter(Boolean)
  if (palabras.length === 0) return 'U'
  return palabras
    .slice(0, 2)
    .map((palabra) => palabra.charAt(0).toUpperCase())
    .join('')
}

export function mapearUsuarioAuth(user: User): Usuario {
  const email = user.email ?? ''
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>
  const nombre =
    textoMeta(meta, 'full_name') ??
    textoMeta(meta, 'name') ??
    textoMeta(meta, 'nombre') ??
    nombreDesdeEmail(email)
  const rol = textoMeta(meta, 'rol') ?? textoMeta(meta, 'role') ?? 'Usuario'
  return {
    nombre,
    rol,
    email,
    iniciales: inicialesDe(nombre),
  }
}

interface ErrorConDetalles {
  message?: unknown
  code?: unknown
  status?: unknown
}

export function mensajeErrorAutenticacion(error: unknown): string {
  const registro =
    typeof error === 'object' && error !== null ? (error as ErrorConDetalles) : {}
  const mensaje =
    typeof registro.message === 'string'
      ? registro.message
      : error instanceof Error
        ? error.message
        : ''
  const codigo = typeof registro.code === 'string' ? registro.code : ''
  const estado = typeof registro.status === 'number' ? registro.status : 0

  if (/invalid login credentials/i.test(mensaje) || codigo === 'invalid_credentials') {
    return 'Correo o contraseña incorrectos.'
  }
  if (/email not confirmed/i.test(mensaje) || codigo === 'email_not_confirmed') {
    return 'Tu correo aún no está confirmado. Revisa tu bandeja de entrada o pide al administrador que lo confirme.'
  }
  if (
    /rate limit|too many requests|over_request_rate_limit/i.test(mensaje) ||
    codigo === 'over_request_rate_limit' ||
    estado === 429
  ) {
    return 'Demasiados intentos. Espera unos minutos antes de volver a probar.'
  }
  if (/invalid api key|no api key|invalid api/i.test(mensaje)) {
    return 'La clave pública de Supabase no es válida. Revisa VITE_SUPABASE_PUBLISHABLE_KEY en .env.local.'
  }
  if (/failed to fetch|networkerror|load failed|fetch failed/i.test(mensaje)) {
    return 'No se pudo conectar con Supabase. Revisa tu conexión e inténtalo de nuevo.'
  }
  return 'No se pudo iniciar sesión. Inténtalo de nuevo.'
}

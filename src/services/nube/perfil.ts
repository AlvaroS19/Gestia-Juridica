import type { SupabaseClient, User } from '@supabase/supabase-js'
import type { Despacho } from '../../types'

const COLUMNAS = 'nombre, nif, direccion, ciudad, telefono, email, web'

/** Devuelve null si la cuenta todavía no ha guardado los datos de su despacho. */
export async function cargarDespacho(
  cliente: SupabaseClient,
  usuarioId: string,
): Promise<Despacho | null> {
  const { data, error } = await cliente
    .from('despachos')
    .select(COLUMNAS)
    .eq('owner_id', usuarioId)
    .maybeSingle()
  if (error) throw error
  return data as Despacho | null
}

export async function guardarDespacho(
  cliente: SupabaseClient,
  usuarioId: string,
  despacho: Despacho,
): Promise<Despacho> {
  const { data, error } = await cliente
    .from('despachos')
    .upsert({ owner_id: usuarioId, ...despacho }, { onConflict: 'owner_id' })
    .select(COLUMNAS)
    .single()
  if (error) throw error
  return data as Despacho
}

/** Solo cambia los metadatos del usuario: ni el correo ni la contraseña. */
export async function guardarNombreVisible(
  cliente: SupabaseClient,
  nombre: string,
): Promise<User> {
  const { data, error } = await cliente.auth.updateUser({ data: { full_name: nombre } })
  if (error) throw error
  return data.user
}

export function mensajeErrorPerfil(error: unknown, accion: 'cargar' | 'guardar'): string {
  const { code, message, status } = (error ?? {}) as {
    code?: string
    message?: string
    status?: number
  }
  const texto = message ?? ''
  if (code === 'PGRST205' || code === '42P01') {
    return 'La base de datos todavía no está preparada para los datos del despacho (falta aplicar una migración).'
  }
  if (/failed to fetch|networkerror|load failed|fetch failed/i.test(texto)) {
    return 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.'
  }
  if (status === 401 || status === 403 || /session|jwt/i.test(texto)) {
    return 'Tu sesión ha caducado. Vuelve a iniciar sesión.'
  }
  if (code === '42501') return 'No tienes permisos para realizar esta operación.'
  if (code === '23514') return 'Algún dato no tiene un formato admitido. Revísalo e inténtalo de nuevo.'
  return accion === 'cargar'
    ? 'No se pudieron cargar los datos del despacho. Inténtalo de nuevo.'
    : 'No se pudieron guardar los cambios. Inténtalo de nuevo.'
}

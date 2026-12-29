export interface ResultadoConfiguracionSupabase {
  configurada: boolean
  error: string | null
}

export function evaluarConfiguracionSupabase(
  urlEntrada: string | undefined,
  claveEntrada: string | undefined,
): ResultadoConfiguracionSupabase {
  const url = (urlEntrada ?? '').trim()
  const clave = (claveEntrada ?? '').trim()

  if (!url && !clave) return { configurada: false, error: null }
  if (!url || !clave) {
    return {
      configurada: false,
      error:
        'Configuración de Supabase incompleta: define VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY en .env.local.',
    }
  }
  if (clave.startsWith('sb_secret_') || clave.startsWith('service_role')) {
    return {
      configurada: false,
      error:
        'La clave configurada parece secreta. Usa únicamente la Publishable key en VITE_SUPABASE_PUBLISHABLE_KEY y retírala del frontend.',
    }
  }
  if (!clave.startsWith('sb_publishable_') && !clave.startsWith('eyJ')) {
    return {
      configurada: false,
      error:
        'VITE_SUPABASE_PUBLISHABLE_KEY no tiene un formato reconocido. Copia la Publishable key del panel de Supabase.',
    }
  }

  try {
    const analizada = new URL(url)
    if (analizada.protocol !== 'https:' && analizada.protocol !== 'http:') {
      return {
        configurada: false,
        error: 'VITE_SUPABASE_URL debe ser una URL http(s) válida del proyecto Supabase.',
      }
    }
  } catch {
    return {
      configurada: false,
      error: 'VITE_SUPABASE_URL no es una URL válida. Usa la Project URL del panel de Supabase.',
    }
  }

  return { configurada: true, error: null }
}

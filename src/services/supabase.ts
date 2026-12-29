import { createClient } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'
import { evaluarConfiguracionSupabase } from './nube/configuracion'

const evaluacion = evaluarConfiguracionSupabase(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
)

export const isSupabaseConfigured = evaluacion.configurada
export const errorConfiguracionSupabase = evaluacion.error

let cliente: SupabaseClient | null = null

export function getSupabaseClient(): SupabaseClient {
  if (!isSupabaseConfigured) {
    throw new Error(
      errorConfiguracionSupabase ??
        'Supabase no está configurado. Define VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY en .env.local.',
    )
  }
  if (!cliente) {
    cliente = createClient(
      (import.meta.env.VITE_SUPABASE_URL ?? '').trim(),
      (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '').trim(),
      {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          storageKey: 'gestia-juridica-auth',
        },
      },
    )
  }
  return cliente
}

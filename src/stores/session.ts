import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import type { User } from '@supabase/supabase-js'
import type { Despacho, Usuario } from '../types'
import { useDatosStore } from './datos'
import {
  errorConfiguracionSupabase,
  getSupabaseClient,
  isSupabaseConfigured,
} from '../services/supabase'
import { mapearUsuarioAuth, mensajeErrorAutenticacion } from '../services/nube/autenticacion'

const USUARIO_DEMO: Usuario = {
  nombre: 'Elena Vargas',
  rol: 'Socia fundadora',
  email: 'elena.vargas@vargasasociados.example',
  iniciales: 'EV',
}

const DESPACHO_DEMO: Despacho = {
  nombre: 'Vargas & Asociados',
  nif: 'B-12345678',
  direccion: 'Calle de Velázquez, 64, 3º B',
  ciudad: '28001 Madrid',
  telefono: '+34 910 456 789',
  email: 'contacto@vargasasociados.example',
  web: 'www.vargasasociados.example',
}

const DESPACHO_NUBE: Despacho = {
  nombre: 'Mi despacho',
  nif: 'No configurado',
  direccion: 'No configurada',
  ciudad: 'No configurada',
  telefono: 'No configurado',
  email: 'No configurado',
  web: 'No configurada',
}

const EQUIPO_DEMO: Usuario[] = [
  USUARIO_DEMO,
  {
    nombre: 'Marta Lozano',
    rol: 'Abogada senior',
    email: 'marta.lozano@vargasasociados.example',
    iniciales: 'ML',
  },
  {
    nombre: 'Daniel Herrero',
    rol: 'Abogado junior',
    email: 'daniel.herrero@vargasasociados.example',
    iniciales: 'DH',
  },
]

export interface ResultadoInicioSesion {
  ok: boolean
  error?: string
}

export const useSessionStore = defineStore('session', () => {
  const esNube = isSupabaseConfigured
  const datos = useDatosStore()

  const usuario = ref<Usuario | null>(esNube ? null : USUARIO_DEMO)
  const despacho = ref<Despacho>(esNube ? DESPACHO_NUBE : DESPACHO_DEMO)
  const equipo = ref<Usuario[]>(esNube ? [] : EQUIPO_DEMO)
  const inicializado = ref(false)
  const cargandoSesion = ref(false)
  const errorConfiguracion = ref<string | null>(errorConfiguracionSupabase)

  const autenticado = computed(() => (esNube ? usuario.value !== null : true))
  const usuarioId = ref<string | null>(null)

  let promesaInicializacion: Promise<void> | null = null
  let escuchandoAuth = false

  async function aplicarSesion(user: User | null): Promise<void> {
    if (!user) {
      usuario.value = null
      usuarioId.value = null
      equipo.value = []
      datos.limpiarNube()
      return
    }
    const mapeado = mapearUsuarioAuth(user)
    usuario.value = mapeado
    usuarioId.value = user.id
    equipo.value = [mapeado]
    await datos.inicializarNube(user.id)
  }

  async function hacerInicializacion(): Promise<void> {
    if (!esNube) {
      inicializado.value = true
      return
    }
    try {
      const cliente = getSupabaseClient()
      if (!escuchandoAuth) {
        escuchandoAuth = true
        cliente.auth.onAuthStateChange((evento) => {
          if (evento === 'SIGNED_OUT') {
            void aplicarSesion(null)
          }
        })
      }
      const { data, error } = await cliente.auth.getSession()
      if (error) throw error
      await aplicarSesion(data.session?.user ?? null)
    } catch (error) {
      errorConfiguracion.value = mensajeErrorAutenticacion(error)
      await aplicarSesion(null)
    } finally {
      inicializado.value = true
    }
  }

  async function inicializar(): Promise<void> {
    if (inicializado.value) return
    if (promesaInicializacion) return promesaInicializacion
    promesaInicializacion = hacerInicializacion().finally(() => {
      promesaInicializacion = null
    })
    return promesaInicializacion
  }

  async function iniciarSesion(
    email: string,
    contrasena: string,
  ): Promise<ResultadoInicioSesion> {
    if (!esNube) {
      inicializado.value = true
      return { ok: true }
    }
    if (cargandoSesion.value) return { ok: false, error: 'Ya se está iniciando la sesión.' }
    const correo = email.trim()
    if (!correo || !contrasena) {
      return { ok: false, error: 'Introduce tu correo electrónico y tu contraseña.' }
    }
    cargandoSesion.value = true
    errorConfiguracion.value = null
    try {
      const { data, error } = await getSupabaseClient().auth.signInWithPassword({
        email: correo,
        password: contrasena,
      })
      if (error) throw error
      if (!data.user) throw new Error('No se recibió el usuario de Supabase.')
      await aplicarSesion(data.user)
      inicializado.value = true
      return { ok: true }
    } catch (error) {
      return { ok: false, error: mensajeErrorAutenticacion(error) }
    } finally {
      cargandoSesion.value = false
    }
  }

  async function cerrarSesion(): Promise<void> {
    if (!esNube) return
    try {
      await getSupabaseClient().auth.signOut()
    } catch {
      // La sesión local se limpia aunque el cierre remoto falle por red.
    }
    await aplicarSesion(null)
  }

  return {
    esNube,
    usuario,
    despacho,
    equipo,
    inicializado,
    cargandoSesion,
    autenticado,
    usuarioId,
    errorConfiguracion,
    inicializar,
    iniciarSesion,
    cerrarSesion,
  }
})

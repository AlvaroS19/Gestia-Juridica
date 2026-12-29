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
import {
  inicialesDe,
  mapearUsuarioAuth,
  mensajeErrorAutenticacion,
} from '../services/nube/autenticacion'
import * as perfil from '../services/nube/perfil'
import { validarDespacho, validarNombreVisible } from '../utils/perfil'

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
  nif: '',
  direccion: '',
  ciudad: '',
  telefono: '',
  email: '',
  web: '',
}

const CLAVE_PERFIL_LOCAL = 'gestia-juridica:perfil:v1'

interface PerfilLocal {
  nombre?: string
  despacho?: Despacho
}

/** Lo guardado en el navegador solo se acepta si sigue siendo válido. */
function leerPerfilLocal(): PerfilLocal {
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE_PERFIL_LOCAL) ?? '{}') as PerfilLocal
    const resultado: PerfilLocal = {}
    if (typeof guardado.nombre === 'string' && !validarNombreVisible(guardado.nombre).error) {
      resultado.nombre = guardado.nombre
    }
    if (guardado.despacho) {
      const { valores, errores } = validarDespacho(guardado.despacho)
      if (Object.keys(errores).length === 0) resultado.despacho = valores
    }
    return resultado
  } catch {
    return {}
  }
}

const conNombre = (usuario: Usuario, nombre: string): Usuario => ({
  ...usuario,
  nombre,
  iniciales: inicialesDe(nombre),
})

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

  const local = esNube ? {} : leerPerfilLocal()
  const usuarioDemo = local.nombre ? conNombre(USUARIO_DEMO, local.nombre) : USUARIO_DEMO

  const usuario = ref<Usuario | null>(esNube ? null : usuarioDemo)
  const despacho = ref<Despacho>(esNube ? DESPACHO_NUBE : (local.despacho ?? DESPACHO_DEMO))
  const equipo = ref<Usuario[]>(esNube ? [] : [usuarioDemo, ...EQUIPO_DEMO.slice(1)])
  const cargandoDespacho = ref(false)
  const errorDespacho = ref<string | null>(null)
  const inicializado = ref(false)
  const cargandoSesion = ref(false)
  const errorConfiguracion = ref<string | null>(errorConfiguracionSupabase)

  const autenticado = computed(() => (esNube ? usuario.value !== null : true))
  const usuarioId = ref<string | null>(null)

  let promesaInicializacion: Promise<void> | null = null
  let escuchandoAuth = false

  async function cargarDespacho(): Promise<void> {
    const id = usuarioId.value
    if (!esNube || !id) return
    cargandoDespacho.value = true
    errorDespacho.value = null
    try {
      const guardado = await perfil.cargarDespacho(getSupabaseClient(), id)
      // La sesión pudo cambiar mientras se esperaba la respuesta.
      if (usuarioId.value !== id) return
      despacho.value = guardado ?? { ...DESPACHO_NUBE }
    } catch (error) {
      if (usuarioId.value !== id) return
      errorDespacho.value = perfil.mensajeErrorPerfil(error, 'cargar')
    } finally {
      if (usuarioId.value === id) cargandoDespacho.value = false
    }
  }

  async function guardarDespacho(valores: Despacho): Promise<ResultadoInicioSesion> {
    try {
      if (!esNube) {
        guardarPerfilLocal({ despacho: valores })
        despacho.value = { ...valores }
        return { ok: true }
      }
      const id = usuarioId.value
      if (!id) return { ok: false, error: 'Tu sesión ha caducado. Vuelve a iniciar sesión.' }
      const guardado = await perfil.guardarDespacho(getSupabaseClient(), id, valores)
      if (usuarioId.value === id) despacho.value = guardado
      return { ok: true }
    } catch (error) {
      return { ok: false, error: perfil.mensajeErrorPerfil(error, 'guardar') }
    }
  }

  async function guardarNombreVisible(nombre: string): Promise<ResultadoInicioSesion> {
    try {
      let actualizado: Usuario
      if (esNube) {
        const id = usuarioId.value
        const user = await perfil.guardarNombreVisible(getSupabaseClient(), nombre)
        if (usuarioId.value !== id) return { ok: true }
        actualizado = mapearUsuarioAuth(user)
        equipo.value = [actualizado]
      } else {
        guardarPerfilLocal({ nombre })
        actualizado = conNombre(usuario.value ?? USUARIO_DEMO, nombre)
        equipo.value = [actualizado, ...equipo.value.slice(1)]
      }
      usuario.value = actualizado
      return { ok: true }
    } catch (error) {
      return { ok: false, error: perfil.mensajeErrorPerfil(error, 'guardar') }
    }
  }

  function guardarPerfilLocal(cambios: PerfilLocal): void {
    localStorage.setItem(CLAVE_PERFIL_LOCAL, JSON.stringify({ ...leerPerfilLocal(), ...cambios }))
  }

  function restablecerPerfilLocal(): void {
    if (esNube) return
    localStorage.removeItem(CLAVE_PERFIL_LOCAL)
    usuario.value = USUARIO_DEMO
    despacho.value = DESPACHO_DEMO
    equipo.value = EQUIPO_DEMO
  }

  async function aplicarSesion(user: User | null): Promise<void> {
    // Nunca se conserva el despacho de la cuenta anterior.
    if (esNube) {
      despacho.value = { ...DESPACHO_NUBE }
      errorDespacho.value = null
      cargandoDespacho.value = false
    }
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
    await Promise.all([datos.inicializarNube(user.id), cargarDespacho()])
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
    cargandoDespacho,
    errorDespacho,
    cargarDespacho,
    guardarDespacho,
    guardarNombreVisible,
    restablecerPerfilLocal,
    inicializar,
    iniciarSesion,
    cerrarSesion,
  }
})

import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { Notificacion } from '../types'

export type FormularioTipo = 'cliente' | 'expediente' | 'documento' | 'evento'

export interface FormularioContexto {
  clienteId?: string
  expedienteId?: string
}

export interface FormularioActivo {
  tipo: FormularioTipo
  id?: string
  contexto?: FormularioContexto
}

export interface ToastActivo {
  id: number
  mensaje: string
  tono: 'exito' | 'error'
}

export const useUiStore = defineStore('ui', () => {
  const sidebarOpen = ref(false)
  const formulario = ref<FormularioActivo | null>(null)
  const toast = ref<ToastActivo | null>(null)
  let temporizadorToast: ReturnType<typeof setTimeout> | undefined
  let contadorToast = 0

  const notificaciones = ref<Notificacion[]>([
    {
      id: 'not-001',
      tipo: 'vencimiento',
      titulo: 'Vencimiento próximo',
      detalle: 'Plazo para aportar documentación · EXP-2026-0174',
      tiempo: 'Hace 20 min',
      leida: false,
      destino: { path: '/agenda' },
    },
    {
      id: 'not-002',
      tipo: 'documento',
      titulo: 'Nuevo documento disponible',
      detalle: 'Facturas proveedor 2026.xlsx · EXP-2026-0153',
      tiempo: 'Hace 2 h',
      leida: false,
      destino: { path: '/documentos', query: { q: 'Facturas proveedor' } },
    },
    {
      id: 'not-003',
      tipo: 'cliente',
      titulo: 'Cliente con nueva actuación',
      detalle: 'Grupo Alborán Hostelería S.L. · EXP-2026-0185',
      tiempo: 'Ayer, 17:40',
      leida: true,
      destino: { path: '/clientes', query: { q: 'Alborán' } },
    },
  ])

  const notificacionesSinLeer = computed(
    () => notificaciones.value.filter((notificacion) => !notificacion.leida).length,
  )

  function toggleSidebar(): void {
    sidebarOpen.value = !sidebarOpen.value
  }

  function closeSidebar(): void {
    sidebarOpen.value = false
  }

  function marcarComoLeida(id: string): void {
    const notificacion = notificaciones.value.find((item) => item.id === id)
    if (notificacion) notificacion.leida = true
  }

  function abrirFormulario(
    tipo: FormularioTipo,
    opciones: { id?: string; contexto?: FormularioContexto } = {},
  ): void {
    formulario.value = { tipo, id: opciones.id, contexto: opciones.contexto }
  }

  function cerrarFormulario(): void {
    formulario.value = null
  }

  function mostrarToast(mensaje: string, tono: 'exito' | 'error' = 'exito'): void {
    clearTimeout(temporizadorToast)
    contadorToast += 1
    toast.value = { id: contadorToast, mensaje, tono }
    temporizadorToast = setTimeout(() => {
      toast.value = null
    }, 4500)
  }

  function cerrarToast(): void {
    clearTimeout(temporizadorToast)
    toast.value = null
  }

  function marcarTodasComoLeidas(): void {
    for (const notificacion of notificaciones.value) {
      notificacion.leida = true
    }
  }

  return {
    sidebarOpen,
    formulario,
    toast,
    notificaciones,
    notificacionesSinLeer,
    toggleSidebar,
    closeSidebar,
    abrirFormulario,
    cerrarFormulario,
    mostrarToast,
    cerrarToast,
    marcarComoLeida,
    marcarTodasComoLeidas,
  }
})

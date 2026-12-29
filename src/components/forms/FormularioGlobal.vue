<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import FormularioCliente from './FormularioCliente.vue'
import FormularioExpediente from './FormularioExpediente.vue'
import FormularioDocumento from './FormularioDocumento.vue'
import FormularioEvento from './FormularioEvento.vue'
import { useDatosStore } from '../../stores/datos'
import { useUiStore } from '../../stores/ui'

const ui = useUiStore()
const datos = useDatosStore()
const { formulario } = storeToRefs(ui)

const cliente = computed(() =>
  formulario.value?.tipo === 'cliente' && formulario.value.id
    ? datos.clientePorId(formulario.value.id)
    : undefined,
)
const expediente = computed(() =>
  formulario.value?.tipo === 'expediente' && formulario.value.id
    ? datos.expedientePorId(formulario.value.id)
    : undefined,
)
const documento = computed(() =>
  formulario.value?.tipo === 'documento' && formulario.value.id
    ? datos.documentoPorId(formulario.value.id)
    : undefined,
)
const evento = computed(() =>
  formulario.value?.tipo === 'evento' && formulario.value.id
    ? datos.eventoPorId(formulario.value.id)
    : undefined,
)

function cerrar(): void {
  ui.cerrarFormulario()
}

function alGuardar(mensaje: string): void {
  ui.cerrarFormulario()
  ui.mostrarToast(mensaje)
}
</script>

<template>
  <template v-if="formulario">
    <FormularioCliente
      v-if="formulario.tipo === 'cliente' && (!formulario.id || cliente)"
      :key="formulario.id ?? 'nuevo-cliente'"
      :cliente="cliente"
      @cerrado="cerrar"
      @guardado="alGuardar"
    />
    <FormularioExpediente
      v-else-if="formulario.tipo === 'expediente' && (!formulario.id || expediente)"
      :key="formulario.id ?? 'nuevo-expediente'"
      :expediente="expediente"
      :contexto="formulario.contexto"
      @cerrado="cerrar"
      @guardado="alGuardar"
    />
    <FormularioDocumento
      v-else-if="formulario.tipo === 'documento' && (!formulario.id || documento)"
      :key="formulario.id ?? 'nuevo-documento'"
      :documento="documento"
      :contexto="formulario.contexto"
      @cerrado="cerrar"
      @guardado="alGuardar"
    />
    <FormularioEvento
      v-else-if="formulario.tipo === 'evento' && (!formulario.id || evento)"
      :key="formulario.id ?? 'nuevo-evento'"
      :evento="evento"
      :contexto="formulario.contexto"
      @cerrado="cerrar"
      @guardado="alGuardar"
    />
  </template>
</template>

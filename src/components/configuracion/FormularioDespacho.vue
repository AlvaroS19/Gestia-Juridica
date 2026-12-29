<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { AlertCircle } from '@lucide/vue'
import { useSessionStore } from '../../stores/session'
import { useUiStore } from '../../stores/ui'
import { validarDespacho, type ErroresDespacho } from '../../utils/perfil'
import type { Despacho } from '../../types'

const session = useSessionStore()
const ui = useUiStore()
const { despacho, errorDespacho, cargandoDespacho } = storeToRefs(session)

const CAMPOS: Array<{
  clave: keyof Despacho
  label: string
  tipo?: string
  autocomplete?: string
  ancho?: boolean
}> = [
  { clave: 'nombre', label: 'Nombre del despacho', autocomplete: 'organization', ancho: true },
  { clave: 'nif', label: 'NIF' },
  { clave: 'telefono', label: 'Teléfono', tipo: 'tel', autocomplete: 'tel' },
  { clave: 'direccion', label: 'Dirección', autocomplete: 'street-address', ancho: true },
  { clave: 'ciudad', label: 'Ciudad y código postal' },
  { clave: 'email', label: 'Correo de contacto del despacho', tipo: 'email' },
  { clave: 'web', label: 'Sitio web', autocomplete: 'url', ancho: true },
]

const borrador = ref<Despacho>({ ...despacho.value })
const errores = ref<ErroresDespacho>({})
const errorGuardado = ref('')
const guardando = ref(false)
const formulario = ref<HTMLFormElement | null>(null)

watch(despacho, (valor) => {
  borrador.value = { ...valor }
  errores.value = {}
  errorGuardado.value = ''
})

const hayCambios = computed(() =>
  CAMPOS.some(({ clave }) => borrador.value[clave] !== despacho.value[clave]),
)
// Sin haber leído lo guardado no se permite escribir: se podría sobrescribir.
const bloqueado = computed(
  () => guardando.value || cargandoDespacho.value || errorDespacho.value !== null,
)

function descartar(): void {
  borrador.value = { ...despacho.value }
  errores.value = {}
  errorGuardado.value = ''
}

async function guardar(): Promise<void> {
  if (bloqueado.value) return
  errorGuardado.value = ''
  const revision = validarDespacho(borrador.value)
  errores.value = revision.errores
  if (Object.keys(revision.errores).length > 0) {
    await nextTick()
    formulario.value?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus()
    return
  }
  guardando.value = true
  const resultado = await session.guardarDespacho(revision.valores)
  guardando.value = false
  if (!resultado.ok) {
    errorGuardado.value = resultado.error ?? ''
    return
  }
  borrador.value = { ...despacho.value }
  ui.mostrarToast('Datos del despacho guardados.')
}
</script>

<template>
  <form ref="formulario" novalidate @submit.prevent="guardar">
    <div v-if="errorDespacho" class="form-error" role="alert">
      <AlertCircle :size="17" aria-hidden="true" />
      <span>{{ errorDespacho }}</span>
      <button type="button" class="btn btn--ghost btn--sm" @click="session.cargarDespacho()">
        Reintentar
      </button>
    </div>
    <p v-else-if="cargandoDespacho" class="field__hint" role="status">Cargando datos…</p>

    <div class="form-grid">
      <div
        v-for="campo in CAMPOS"
        :key="campo.clave"
        class="field"
        :class="{ 'field--full': campo.ancho }"
      >
        <label class="field__label" :for="`despacho-${campo.clave}`">
          {{ campo.label }}
          <span v-if="campo.clave !== 'nombre'" class="field__hint">(opcional)</span>
        </label>
        <input
          :id="`despacho-${campo.clave}`"
          v-model="borrador[campo.clave]"
          class="input"
          :type="campo.tipo ?? 'text'"
          :autocomplete="campo.autocomplete ?? 'off'"
          :required="campo.clave === 'nombre'"
          :disabled="bloqueado"
          :aria-invalid="errores[campo.clave] ? 'true' : undefined"
          :aria-describedby="errores[campo.clave] ? `despacho-${campo.clave}-error` : undefined"
        />
        <p
          v-if="errores[campo.clave]"
          :id="`despacho-${campo.clave}-error`"
          class="field__error"
        >
          {{ errores[campo.clave] }}
        </p>
      </div>
    </div>

    <div v-if="errorGuardado" class="form-error" role="alert">
      <AlertCircle :size="17" aria-hidden="true" />
      <span>{{ errorGuardado }}</span>
    </div>
    <div class="form-actions">
      <button
        v-if="hayCambios"
        type="button"
        class="btn btn--secondary"
        :disabled="guardando"
        @click="descartar"
      >
        Descartar cambios
      </button>
      <button type="submit" class="btn btn--primary" :disabled="bloqueado || !hayCambios">
        {{ guardando ? 'Guardando…' : 'Guardar datos del despacho' }}
      </button>
    </div>
  </form>
</template>

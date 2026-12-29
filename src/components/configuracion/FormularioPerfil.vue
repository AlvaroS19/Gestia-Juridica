<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { AlertCircle } from '@lucide/vue'
import { useSessionStore } from '../../stores/session'
import { useUiStore } from '../../stores/ui'
import { validarNombreVisible } from '../../utils/perfil'

const session = useSessionStore()
const ui = useUiStore()

const nombre = ref(session.usuario?.nombre ?? '')
const error = ref('')
const errorGuardado = ref('')
const guardando = ref(false)
const campo = ref<HTMLInputElement | null>(null)

watch(
  () => session.usuario?.nombre,
  (valor) => {
    nombre.value = valor ?? ''
    error.value = ''
    errorGuardado.value = ''
  },
)

const hayCambios = computed(() => nombre.value !== (session.usuario?.nombre ?? ''))

async function guardar(): Promise<void> {
  if (guardando.value) return
  errorGuardado.value = ''
  const revision = validarNombreVisible(nombre.value)
  error.value = revision.error
  if (revision.error) {
    campo.value?.focus()
    return
  }
  guardando.value = true
  const resultado = await session.guardarNombreVisible(revision.valor)
  guardando.value = false
  if (!resultado.ok) {
    errorGuardado.value = resultado.error ?? ''
    return
  }
  nombre.value = revision.valor
  ui.mostrarToast('Nombre actualizado.')
}
</script>

<template>
  <form class="form" novalidate @submit.prevent="guardar">
    <div class="field">
      <label class="field__label" for="perfil-nombre">Nombre y apellidos</label>
      <input
        id="perfil-nombre"
        ref="campo"
        v-model="nombre"
        class="input"
        type="text"
        autocomplete="name"
        required
        :disabled="guardando"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="error ? 'perfil-nombre-error' : 'perfil-nombre-ayuda'"
      />
      <p v-if="error" id="perfil-nombre-error" class="field__error">{{ error }}</p>
      <p v-else id="perfil-nombre-ayuda" class="field__hint">
        Es el nombre que verás en la aplicación. No cambia tu correo de acceso.
      </p>
    </div>
    <div v-if="errorGuardado" class="form-error" role="alert">
      <AlertCircle :size="17" aria-hidden="true" />
      <span>{{ errorGuardado }}</span>
    </div>
    <div class="form-actions">
      <button type="submit" class="btn btn--primary" :disabled="guardando || !hayCambios">
        {{ guardando ? 'Guardando…' : 'Guardar nombre' }}
      </button>
    </div>
  </form>
</template>

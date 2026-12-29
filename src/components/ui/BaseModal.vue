<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { X } from '@lucide/vue'

const props = defineProps<{ open: boolean; title: string }>()
const emit = defineEmits<{ close: [] }>()

const dialogo = ref<HTMLElement | null>(null)
const botonCerrar = ref<HTMLButtonElement | null>(null)
let elementoPrevio: HTMLElement | null = null
let overflowPrevio = ''

function enfocables(): HTMLElement[] {
  if (!dialogo.value) return []
  return Array.from(
    dialogo.value.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((el) => el.offsetParent !== null)
}

function onKeydown(event: KeyboardEvent): void {
  if (!props.open) return
  if (event.key === 'Escape') {
    emit('close')
    return
  }
  if (event.key !== 'Tab' || !dialogo.value) return
  const items = enfocables()
  if (items.length === 0) {
    event.preventDefault()
    return
  }
  const primero = items[0]
  const ultimo = items[items.length - 1]
  const activo = document.activeElement
  if (event.shiftKey && (activo === primero || !dialogo.value.contains(activo))) {
    event.preventDefault()
    ultimo.focus()
  } else if (!event.shiftKey && (activo === ultimo || !dialogo.value.contains(activo))) {
    event.preventDefault()
    primero.focus()
  }
}

function bloquearScroll(activo: boolean): void {
  if (typeof document === 'undefined') return
  if (activo) {
    overflowPrevio = document.body.style.overflow
    document.body.style.overflow = 'hidden'
  } else {
    document.body.style.overflow = overflowPrevio
  }
}

watch(
  () => props.open,
  async (abierto) => {
    if (typeof document === 'undefined') return
    if (abierto) {
      elementoPrevio = document.activeElement instanceof HTMLElement ? document.activeElement : null
      bloquearScroll(true)
      document.addEventListener('keydown', onKeydown)
      await nextTick()
      const autoenfocar = dialogo.value?.querySelector<HTMLElement>('[data-autofocus]')
      ;(autoenfocar ?? botonCerrar.value)?.focus()
    } else {
      document.removeEventListener('keydown', onKeydown)
      bloquearScroll(false)
      elementoPrevio?.focus()
      elementoPrevio = null
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  if (typeof document === 'undefined') return
  document.removeEventListener('keydown', onKeydown)
  if (props.open) bloquearScroll(false)
})
</script>

<template>
  <Teleport to="body">
    <Transition name="modal">
      <div v-if="open" class="modal-backdrop" @click.self="emit('close')">
        <div ref="dialogo" class="modal" role="dialog" aria-modal="true" :aria-label="title">
          <button
            ref="botonCerrar"
            type="button"
            class="modal__close"
            aria-label="Cerrar"
            @click="emit('close')"
          >
            <X :size="18" aria-hidden="true" />
          </button>
          <slot />
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

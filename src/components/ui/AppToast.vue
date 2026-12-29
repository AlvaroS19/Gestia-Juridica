<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { AlertCircle, CheckCircle2, X } from '@lucide/vue'
import { useUiStore } from '../../stores/ui'

const ui = useUiStore()
const { toast } = storeToRefs(ui)
</script>

<template>
  <div class="toast-host" aria-live="polite" aria-atomic="true">
    <Transition name="toast">
      <div v-if="toast" class="toast" :class="`toast--${toast.tono}`" role="status">
        <component
          :is="toast.tono === 'error' ? AlertCircle : CheckCircle2"
          :size="18"
          aria-hidden="true"
        />
        <p class="toast__text">{{ toast.mensaje }}</p>
        <button type="button" class="toast__close" aria-label="Cerrar aviso" @click="ui.cerrarToast()">
          <X :size="16" aria-hidden="true" />
        </button>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.toast-host {
  position: fixed;
  right: 20px;
  bottom: 20px;
  z-index: 150;
  width: min(420px, calc(100vw - 32px));
  pointer-events: none;
}

.toast {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 12px 12px 14px;
  border: 1px solid var(--color-border-strong);
  border-radius: 6px;
  background: var(--color-surface);
  box-shadow: var(--shadow-lg);
  color: var(--color-text);
  pointer-events: auto;
}

.toast > svg {
  flex-shrink: 0;
  margin-top: 2px;
}

.toast--exito > svg {
  color: var(--color-green-700);
}

.toast--error > svg {
  color: var(--color-red-700);
}

.toast__text {
  flex: 1;
  font-size: 14px;
  line-height: 1.45;
}

.toast__close {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--color-text-muted);
}

.toast__close:hover {
  background: var(--color-slate-100);
  color: var(--color-text);
}

.toast-enter-active,
.toast-leave-active {
  transition: opacity 160ms ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
}

@media (max-width: 640px) {
  .toast-host {
    right: 16px;
    bottom: 16px;
  }
}
</style>

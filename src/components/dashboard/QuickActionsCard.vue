<script setup lang="ts">
import { CalendarPlus, FolderPlus, Upload, UserPlus } from '@lucide/vue'
import { useUiStore } from '../../stores/ui'

const ui = useUiStore()
</script>

<template>
  <section class="card quick-actions" aria-labelledby="acciones-titulo">
    <header class="card__header">
      <div>
        <h2 id="acciones-titulo" class="card__title">Acciones rápidas</h2>
        <p class="card__subtitle">Registra un asunto o movimiento del despacho</p>
      </div>
    </header>
    <div class="card__body">
      <div class="quick-actions__buttons">
        <button
          type="button"
          class="btn btn--primary quick-actions__btn"
          @click="ui.abrirFormulario('expediente')"
        >
          <FolderPlus :size="17" aria-hidden="true" />
          Nuevo expediente
        </button>
        <button
          type="button"
          class="btn btn--secondary quick-actions__btn"
          @click="ui.abrirFormulario('cliente')"
        >
          <UserPlus :size="17" aria-hidden="true" />
          Nuevo cliente
        </button>
        <button
          type="button"
          class="btn btn--secondary quick-actions__btn"
          @click="ui.abrirFormulario('documento')"
        >
          <Upload :size="17" aria-hidden="true" />
          Subir documento
        </button>
        <button
          type="button"
          class="btn btn--secondary quick-actions__btn"
          @click="ui.abrirFormulario('evento')"
        >
          <CalendarPlus :size="17" aria-hidden="true" />
          Nueva actuación
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.quick-actions__buttons {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.quick-actions__btn {
  justify-content: flex-start;
  width: 100%;
}
</style>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { storeToRefs } from 'pinia'
import AppSidebar from './AppSidebar.vue'
import AppTopbar from './AppTopbar.vue'
import { useDatosStore } from '../../stores/datos'
import { useUiStore } from '../../stores/ui'

const ui = useUiStore()
const datos = useDatosStore()
const { sidebarOpen } = storeToRefs(ui)
const { cargando, nubeLista, errorCarga } = storeToRefs(datos)
const route = useRoute()

watch(
  () => route.fullPath,
  () => {
    ui.closeSidebar()
  },
)

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && sidebarOpen.value) ui.closeSidebar()
}

onMounted(() => document.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => document.removeEventListener('keydown', onKeydown))
</script>

<template>
  <div class="app-shell">
    <a class="skip-link" href="#contenido-principal">Saltar al contenido principal</a>
    <AppSidebar />
    <div class="app-main">
      <AppTopbar />
      <main id="contenido-principal" class="app-content" tabindex="-1">
        <template v-if="datos.esNube && !nubeLista">
          <div class="card" role="status" aria-live="polite">
            <div class="card__body">
              <template v-if="errorCarga">
                <h2 class="card__title">No se pudieron cargar los datos</h2>
                <p class="card__subtitle" role="alert">{{ errorCarga }}</p>
                <button
                  type="button"
                  class="btn btn--primary"
                  :disabled="cargando"
                  @click="datos.recargarNube()"
                >
                  {{ cargando ? 'Reintentando…' : 'Reintentar' }}
                </button>
              </template>
              <template v-else>
                <h2 class="card__title">Cargando datos de tu cuenta…</h2>
                <p class="card__subtitle">Conectando con Supabase.</p>
              </template>
            </div>
          </div>
        </template>
        <RouterView v-else />
      </main>
    </div>
    <Transition name="overlay">
      <div
        v-if="sidebarOpen"
        class="sidebar-overlay"
        aria-hidden="true"
        @click="ui.closeSidebar()"
      />
    </Transition>
  </div>
</template>

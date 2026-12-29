<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { ChevronDown, LogOut, Settings } from '@lucide/vue'
import { useSessionStore } from '../../stores/session'
import { useClickOutside, useEscape } from '../../composables/useDismiss'

const router = useRouter()
const session = useSessionStore()
const { usuario } = storeToRefs(session)

const root = ref<HTMLElement | null>(null)
const abierto = ref(false)

const nombreCorto = computed(() => {
  const nombre = usuario.value?.nombre ?? 'Usuario'
  return nombre.split(' ')[0] ?? nombre
})

function alternar(): void {
  abierto.value = !abierto.value
}

function cerrar(): void {
  abierto.value = false
}

async function cerrarSesion(): Promise<void> {
  cerrar()
  await session.cerrarSesion()
  router.push({ path: '/login', query: { sesion: 'cerrada' } })
}

useClickOutside(root, cerrar)
useEscape(cerrar)
</script>

<template>
  <div ref="root" class="topbar-popover">
    <button
      type="button"
      class="profile-trigger"
      :aria-label="`Menú de ${usuario?.nombre ?? 'usuario'}`"
      aria-haspopup="true"
      :aria-expanded="abierto"
      @click="alternar"
    >
      <span class="avatar" aria-hidden="true">{{ usuario?.iniciales }}</span>
      <span class="profile-trigger__text">
        <span class="profile-trigger__name">{{ nombreCorto }}</span>
        <span class="profile-trigger__role">{{ usuario?.rol }}</span>
      </span>
      <ChevronDown class="profile-trigger__chevron" :size="16" aria-hidden="true" />
    </button>

    <div v-if="abierto" class="popover-panel profile-panel">
      <div class="profile-panel__head">
        <span class="avatar avatar--lg" aria-hidden="true">{{ usuario?.iniciales }}</span>
        <div class="profile-panel__identity">
          <p class="profile-panel__name">{{ usuario?.nombre }}</p>
          <p class="profile-panel__role">{{ usuario?.rol }}</p>
          <p class="profile-panel__email">{{ usuario?.email }}</p>
        </div>
      </div>

      <div class="profile-panel__menu">
        <RouterLink to="/configuracion" class="profile-panel__item" @click="cerrar">
          <Settings :size="17" aria-hidden="true" />
          <span>Configuración</span>
        </RouterLink>
        <button type="button" class="profile-panel__item" @click="cerrarSesion">
          <LogOut :size="17" aria-hidden="true" />
          <span>Cerrar sesión</span>
        </button>
      </div>

      <p class="profile-panel__foot">{{ session.esNube ? 'Sesión de Supabase' : 'Sesión de demostración' }}</p>
    </div>
  </div>
</template>

<style scoped>
.topbar-popover {
  position: relative;
}

.profile-trigger {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 4px 8px 4px 4px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  transition:
    background-color var(--transition),
    border-color var(--transition);
}

.profile-trigger:hover {
  background: var(--color-surface-muted);
  border-color: var(--color-border);
}

.profile-trigger__text {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  line-height: 1.3;
}

.profile-trigger__name {
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text);
  white-space: nowrap;
}

.profile-trigger__role {
  font-size: 12.5px;
  color: var(--color-text-muted);
  white-space: nowrap;
}

.profile-trigger__chevron {
  color: var(--color-text-muted);
}

.profile-panel {
  width: 276px;
  max-width: calc(100vw - 24px);
}

.profile-panel__head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 18px 18px 14px;
  border-bottom: 1px solid var(--color-border);
}

.profile-panel__identity {
  min-width: 0;
}

.profile-panel__name {
  font-size: 14px;
  font-weight: 650;
  color: var(--color-text);
}

.profile-panel__role {
  margin-top: 1px;
  font-size: 13px;
  color: var(--color-text-secondary);
}

.profile-panel__email {
  margin-top: 3px;
  overflow: hidden;
  font-size: 12.5px;
  color: var(--color-text-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.profile-panel__menu {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px;
}

.profile-panel__item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 9px 10px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  font-size: 14px;
  font-weight: 500;
  color: var(--color-text-secondary);
  text-align: left;
  transition:
    background-color var(--transition),
    color var(--transition);
}

.profile-panel__item:hover {
  background: var(--color-slate-100);
  color: var(--color-text);
}

.profile-panel__foot {
  padding: 10px 18px;
  border-top: 1px solid var(--color-border);
  background: var(--color-surface-muted);
  font-size: 12.5px;
  color: var(--color-text-muted);
}

@media (max-width: 767px) {
  .profile-trigger__text,
  .profile-trigger__chevron {
    display: none;
  }

  .profile-trigger {
    padding: 3px;
  }
}
</style>

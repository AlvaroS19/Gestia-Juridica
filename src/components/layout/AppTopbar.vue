<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { storeToRefs } from 'pinia'
import { Menu } from '@lucide/vue'
import TopbarSearch from './TopbarSearch.vue'
import TopbarNotifications from './TopbarNotifications.vue'
import TopbarProfile from './TopbarProfile.vue'
import { useUiStore } from '../../stores/ui'

const route = useRoute()
const ui = useUiStore()
const { sidebarOpen } = storeToRefs(ui)

const tituloPagina = computed(() => route.meta.title ?? 'Gestia Jurídica')
</script>

<template>
  <header class="topbar">
    <div class="topbar__row">
      <button
        type="button"
        class="icon-btn topbar__menu"
        aria-label="Abrir menú de navegación"
        aria-controls="navegacion-principal"
        :aria-expanded="sidebarOpen"
        @click="ui.toggleSidebar()"
      >
        <Menu :size="21" aria-hidden="true" />
      </button>

      <span class="topbar__title">{{ tituloPagina }}</span>

      <div class="topbar__search">
        <TopbarSearch />
      </div>

      <div class="topbar__actions">
        <TopbarNotifications />
        <span class="topbar__divider" aria-hidden="true" />
        <TopbarProfile />
      </div>
    </div>
  </header>
</template>

<style scoped>
.topbar {
  position: sticky;
  top: 0;
  z-index: 50;
  border-bottom: 1px solid var(--color-border);
  background: var(--color-surface);
}

.topbar__row {
  display: flex;
  align-items: center;
  gap: 16px;
  height: var(--topbar-height);
  padding: 0 32px;
}

.topbar__menu {
  display: none;
}

.topbar__title {
  font-size: 15px;
  font-weight: 600;
  color: var(--color-text);
  white-space: nowrap;
}

.topbar__search {
  flex: 1;
  width: 100%;
  max-width: 440px;
}

.topbar__actions {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-left: auto;
}

.topbar__divider {
  width: 1px;
  height: 24px;
  margin: 0 6px;
  background: var(--color-border);
}

@media (max-width: 1023px) {
  .topbar__row {
    padding: 0 20px;
  }

  .topbar__menu {
    display: grid;
  }
}

@media (max-width: 767px) {
  .topbar__row {
    flex-wrap: wrap;
    row-gap: 10px;
    height: auto;
    padding: 10px 16px 12px;
  }

  .topbar__title {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .topbar__search {
    order: 3;
    flex: 1 0 100%;
    max-width: none;
  }

  .topbar__divider {
    display: none;
  }
}
</style>

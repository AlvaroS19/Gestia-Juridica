<script setup lang="ts">
import { ref, type Component } from 'vue'
import { storeToRefs } from 'pinia'
import { Bell, CalendarClock, FileText, UserPlus } from '@lucide/vue'
import { useUiStore } from '../../stores/ui'
import { useClickOutside, useEscape } from '../../composables/useDismiss'
import type { Notificacion, NotificacionTipo } from '../../types'

const ui = useUiStore()
const { notificaciones, notificacionesSinLeer } = storeToRefs(ui)

const root = ref<HTMLElement | null>(null)
const abierto = ref(false)

const ICONOS: Record<NotificacionTipo, Component> = {
  documento: FileText,
  vencimiento: CalendarClock,
  cliente: UserPlus,
}

function alternar(): void {
  abierto.value = !abierto.value
}

function cerrar(): void {
  abierto.value = false
}

function seleccionar(notificacion: Notificacion): void {
  ui.marcarComoLeida(notificacion.id)
  cerrar()
}

function leerTodas(): void {
  ui.marcarTodasComoLeidas()
}

useClickOutside(root, cerrar)
useEscape(cerrar)
</script>

<template>
  <div ref="root" class="topbar-popover">
    <button
      type="button"
      class="icon-btn topbar-popover__trigger"
      :aria-label="notificacionesSinLeer > 0 ? `Notificaciones, ${notificacionesSinLeer} sin leer` : 'Notificaciones'"
      aria-haspopup="true"
      :aria-expanded="abierto"
      @click="alternar"
    >
      <Bell :size="19" :stroke-width="1.9" aria-hidden="true" />
      <span v-if="notificacionesSinLeer > 0" class="topbar-popover__badge" aria-hidden="true">
        {{ notificacionesSinLeer }}
      </span>
    </button>

    <div v-if="abierto" class="popover-panel notifications-panel">
      <div class="notifications-panel__header">
        <div>
          <p class="notifications-panel__title">Notificaciones</p>
          <p class="notifications-panel__sub" aria-live="polite">
            {{ notificacionesSinLeer }} sin leer
          </p>
        </div>
        <button
          type="button"
          class="notifications-panel__read-all"
          :disabled="notificacionesSinLeer === 0"
          @click="leerTodas"
        >
          Marcar todas como leídas
        </button>
      </div>

      <ul class="notifications-panel__list">
        <li v-for="notificacion in notificaciones" :key="notificacion.id">
          <RouterLink
            :to="notificacion.destino"
            class="notif-item"
            :class="{ 'notif-item--leida': notificacion.leida }"
            @click="seleccionar(notificacion)"
          >
            <span class="notif-item__icon" :class="`notif-item__icon--${notificacion.tipo}`">
              <component :is="ICONOS[notificacion.tipo]" :size="16" aria-hidden="true" />
            </span>
            <span class="notif-item__body">
              <span class="notif-item__title">{{ notificacion.titulo }}</span>
              <span class="notif-item__detail">{{ notificacion.detalle }}</span>
              <span class="notif-item__time">{{ notificacion.tiempo }}</span>
            </span>
            <span v-if="!notificacion.leida" class="notif-item__dot"><span class="sr-only">Sin leer</span></span>
          </RouterLink>
        </li>
      </ul>

      <p class="notifications-panel__foot">Notificaciones de ejemplo</p>
    </div>
  </div>
</template>

<style scoped>
.topbar-popover {
  position: relative;
}

.topbar-popover__trigger {
  position: relative;
}

.topbar-popover__badge {
  position: absolute;
  top: 3px;
  right: 3px;
  display: grid;
  place-items: center;
  min-width: 18px;
  height: 18px;
  padding: 0 4px;
  border: 2px solid #ffffff;
  border-radius: 999px;
  background: var(--color-blue-600);
  color: #ffffff;
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
}

.notifications-panel {
  width: 360px;
  max-width: calc(100vw - 24px);
}

.notifications-panel__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 16px 12px;
  border-bottom: 1px solid var(--color-border);
}

.notifications-panel__title {
  font-size: 14px;
  font-weight: 650;
  color: var(--color-text);
}

.notifications-panel__sub {
  margin-top: 1px;
  font-size: 12.5px;
  color: var(--color-text-muted);
}

.notifications-panel__read-all {
  padding: 6px 8px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--color-blue-700);
  text-align: right;
  transition: background-color var(--transition);
}

.notifications-panel__read-all:hover:not(:disabled) {
  background: var(--color-blue-50);
}

.notifications-panel__read-all:disabled {
  color: var(--color-text-soft);
  cursor: default;
}

.notifications-panel__list {
  max-height: 330px;
  overflow-y: auto;
}

.notif-item {
  display: flex;
  align-items: flex-start;
  gap: 11px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--color-border);
  transition: background-color var(--transition);
}

.notif-item:hover {
  background: var(--color-surface-muted);
}

.notif-item--leida {
  opacity: 0.7;
}

.notif-item__icon {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 34px;
  height: 34px;
  border-radius: 6px;
}

.notif-item__icon--vencimiento {
  background: var(--color-amber-50);
  color: var(--color-amber-700);
}

.notif-item__icon--documento {
  background: var(--color-blue-50);
  color: var(--color-blue-700);
}

.notif-item__icon--cliente {
  background: var(--color-green-50);
  color: var(--color-green-700);
}

.notif-item__body {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
}

.notif-item__title {
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text);
}

.notif-item__detail {
  margin-top: 1px;
  font-size: 13.5px;
  line-height: 1.45;
  color: var(--color-text-secondary);
}

.notif-item__time {
  margin-top: 4px;
  font-size: 12.5px;
  color: var(--color-text-muted);
}

.notif-item__dot {
  flex-shrink: 0;
  width: 8px;
  height: 8px;
  margin-top: 5px;
  border-radius: 50%;
  background: var(--color-blue-600);
}

.notifications-panel__foot {
  padding: 10px 16px;
  background: var(--color-surface-muted);
  font-size: 12.5px;
  color: var(--color-text-muted);
}

@media (max-width: 767px) {
  .notifications-panel {
    position: fixed;
    top: 112px;
    left: 12px;
    right: 12px;
    width: auto;
    max-width: none;
  }
}
</style>

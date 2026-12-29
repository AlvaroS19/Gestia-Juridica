<script setup lang="ts">
import { computed, type Component } from 'vue'
import {
  AlarmClock,
  Briefcase,
  ClipboardList,
  Clock,
  Gavel,
  MapPin,
  Pencil,
  Trash2,
  Users,
} from '@lucide/vue'
import AppBadge from '../ui/AppBadge.vue'
import type { EventoAgenda, TipoEvento } from '../../types'
import { TIPO_EVENTO_META } from '../../utils/labels'
import { formatHora } from '../../utils/format'

const props = withDefaults(
  defineProps<{ evento: EventoAgenda; expedienteId?: string; mostrarAcciones?: boolean }>(),
  { expedienteId: undefined, mostrarAcciones: false },
)
const emit = defineEmits<{ editar: []; eliminar: [] }>()

const ICONOS: Record<TipoEvento, Component> = {
  vista: Gavel,
  plazo: AlarmClock,
  reunion: Users,
  diligencia: ClipboardList,
}

const meta = computed(() => TIPO_EVENTO_META[props.evento.tipo])
const icono = computed(() => ICONOS[props.evento.tipo])
const hora = computed(() =>
  props.evento.todoElDia ? 'Todo el día' : formatHora(props.evento.inicio),
)
</script>

<template>
  <article class="agenda-item" :class="`agenda-item--${evento.tipo}`">
    <span class="agenda-item__icon">
      <component :is="icono" :size="19" :stroke-width="1.9" aria-hidden="true" />
    </span>

    <div class="agenda-item__body">
      <div class="agenda-item__top">
        <span class="agenda-item__hora">
          <Clock :size="13" aria-hidden="true" />
          {{ hora }}
        </span>
        <AppBadge :tono="meta.tono" punto>{{ meta.label }}</AppBadge>
      </div>

      <h3 class="agenda-item__title">{{ evento.titulo }}</h3>
      <p class="agenda-item__desc">{{ evento.descripcion }}</p>

      <div class="agenda-item__meta">
        <span class="agenda-item__meta-item">
          <MapPin :size="14" aria-hidden="true" />
          {{ evento.lugar }}
        </span>
        <RouterLink
          v-if="evento.expedienteRef"
          :to="
            expedienteId
              ? `/expedientes/${expedienteId}`
              : { path: '/expedientes', query: { q: evento.expedienteRef } }
          "
          class="agenda-item__meta-link"
        >
          <Briefcase :size="14" aria-hidden="true" />
          {{ evento.expedienteRef }}
        </RouterLink>
        <span v-if="evento.clienteNombre" class="agenda-item__meta-item">
          <Users :size="14" aria-hidden="true" />
          {{ evento.clienteNombre }}
        </span>
      </div>

      <div v-if="mostrarAcciones" class="agenda-item__actions">
        <button
          type="button"
          class="btn btn--ghost btn--sm"
          :aria-label="`Editar actuación ${evento.titulo}`"
          @click="emit('editar')"
        >
          <Pencil :size="14" aria-hidden="true" />
          Editar
        </button>
        <button
          type="button"
          class="btn btn--ghost btn--sm btn--ghost-danger"
          :aria-label="`Eliminar actuación ${evento.titulo}`"
          @click="emit('eliminar')"
        >
          <Trash2 :size="14" aria-hidden="true" />
          Eliminar
        </button>
      </div>
    </div>
  </article>
</template>

<style scoped>
.agenda-item {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 18px 20px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  transition:
    border-color var(--transition),
    box-shadow var(--transition);
}

.agenda-item:hover {
  border-color: #cbd6e5;
  box-shadow: var(--shadow-sm);
}

.agenda-item__icon {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 40px;
  height: 40px;
  border-radius: 6px;
}

.agenda-item--vista .agenda-item__icon {
  background: var(--color-blue-50);
  color: var(--color-blue-700);
}

.agenda-item--plazo .agenda-item__icon {
  background: var(--color-amber-50);
  color: var(--color-amber-700);
}

.agenda-item--reunion .agenda-item__icon {
  background: var(--color-green-50);
  color: var(--color-green-700);
}

.agenda-item--diligencia .agenda-item__icon {
  background: var(--color-slate-100);
  color: var(--color-text-secondary);
}

.agenda-item__body {
  flex: 1;
  min-width: 0;
}

.agenda-item__top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.agenda-item__hora {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 13px;
  font-weight: 600;
  color: var(--color-text-secondary);
  font-variant-numeric: tabular-nums;
}

.agenda-item__title {
  margin-top: 7px;
  font-size: 16px;
  font-weight: 650;
  letter-spacing: -0.01em;
  line-height: 1.35;
  color: var(--color-text);
}

.agenda-item__desc {
  margin-top: 4px;
  font-size: 14px;
  line-height: 1.55;
  color: var(--color-text-secondary);
}

.agenda-item__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 16px;
  margin-top: 11px;
  font-size: 13px;
  color: var(--color-text-muted);
}

.agenda-item__meta-item,
.agenda-item__meta-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.agenda-item__meta-link {
  font-weight: 600;
  color: var(--color-blue-700);
  transition: color var(--transition);
}

.agenda-item__meta-link:hover {
  color: var(--color-navy-900);
  text-decoration: underline;
}

.agenda-item__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px solid var(--color-border);
}

@media (max-width: 560px) {
  .agenda-item {
    padding: 16px;
    gap: 12px;
  }
}
</style>

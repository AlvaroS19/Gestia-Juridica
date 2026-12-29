<script setup lang="ts">
import { computed, ref, type Component } from 'vue'
import {
  AlarmClock,
  CalendarPlus,
  ClipboardList,
  Gavel,
  Users,
} from '@lucide/vue'
import PageHeader from '../components/ui/PageHeader.vue'
import InfoNotice from '../components/ui/InfoNotice.vue'
import EmptyState from '../components/ui/EmptyState.vue'
import BaseModal from '../components/ui/BaseModal.vue'
import AgendaEventItem from '../components/agenda/AgendaEventItem.vue'
import { useDatosStore } from '../stores/datos'
import { useUiStore } from '../stores/ui'
import { claveDia, diferenciaDiasCalendario } from '../utils/date'
import { etiquetaDiaRelativa, formatFechaMedia } from '../utils/format'
import { TIPO_EVENTO_META, TIPOS_EVENTO } from '../utils/labels'
import type { EventoAgenda, TipoEvento } from '../types'

interface GrupoDia {
  clave: string
  inicio: string
  eventos: EventoAgenda[]
}

const datos = useDatosStore()
const ui = useUiStore()
const eventoAEliminar = ref<EventoAgenda | null>(null)
const eliminandoEvento = ref(false)

const eventos = computed(() => datos.proximosEventos)

const ICONOS_TIPO: Record<TipoEvento, Component> = {
  vista: Gavel,
  plazo: AlarmClock,
  reunion: Users,
  diligencia: ClipboardList,
}

const RESUMEN_LABELS: Record<TipoEvento, string> = {
  vista: 'Vistas',
  plazo: 'Plazos',
  reunion: 'Reuniones',
  diligencia: 'Diligencias',
}

const grupos = computed<GrupoDia[]>(() => {
  const mapa = new Map<string, GrupoDia>()
  for (const evento of eventos.value) {
    const clave = claveDia(evento.inicio)
    const grupo = mapa.get(clave)
    if (grupo) {
      grupo.eventos.push(evento)
    } else {
      mapa.set(clave, { clave, inicio: evento.inicio, eventos: [evento] })
    }
  }
  return Array.from(mapa.values())
})

const expedienteIdPorRef = computed(() => {
  const mapa = new Map<string, string>()
  for (const expediente of datos.expedientes) mapa.set(expediente.referencia, expediente.id)
  return mapa
})

const resumen = computed(() => {
  const proximos = eventos.value.filter((evento) => {
    const dias = diferenciaDiasCalendario(evento.inicio)
    return dias >= 0 && dias <= 30
  })
  return TIPOS_EVENTO.map((tipo) => ({
    tipo,
    label: RESUMEN_LABELS[tipo],
    tono: TIPO_EVENTO_META[tipo].tono,
    total: proximos.filter((evento) => evento.tipo === tipo).length,
  }))
})

function nuevaActuacion(): void {
  ui.abrirFormulario('evento')
}

function editarEvento(evento: EventoAgenda): void {
  ui.abrirFormulario('evento', { id: evento.id })
}

async function confirmarEliminarEvento(): Promise<void> {
  if (!eventoAEliminar.value || eliminandoEvento.value) return
  const evento = eventoAEliminar.value
  eliminandoEvento.value = true
  try {
    await datos.eliminarEvento(evento.id)
    eventoAEliminar.value = null
    ui.mostrarToast(`Actuación «${evento.titulo}» eliminada.`)
  } catch (error) {
    ui.mostrarToast(
      error instanceof Error ? error.message : 'No se pudo eliminar la actuación.',
      'error',
    )
  } finally {
    eliminandoEvento.value = false
  }
}
</script>

<template>
  <div class="page">
    <PageHeader
      titulo="Agenda"
      descripcion="Próximas actuaciones, vistas, plazos y reuniones del despacho."
    >
      <template #actions>
        <button type="button" class="btn btn--primary" @click="nuevaActuacion">
          <CalendarPlus :size="17" aria-hidden="true" />
          Nueva actuación
        </button>
      </template>
    </PageHeader>

    <InfoNotice tono="neutral">
      {{
        datos.esNube
          ? 'Las actuaciones se guardan en tu cuenta de Supabase.'
          : 'Las actuaciones nuevas y sus cambios se guardan solo en este navegador.'
      }}
    </InfoNotice>

    <div class="agenda-layout">
      <div class="agenda-main">
        <template v-if="grupos.length > 0">
          <section
            v-for="grupo in grupos"
            :key="grupo.clave"
            class="agenda-day"
            :aria-label="`${etiquetaDiaRelativa(grupo.inicio)}, ${formatFechaMedia(grupo.inicio)}`"
          >
            <header class="agenda-day__header">
              <h2 class="agenda-day__label">{{ etiquetaDiaRelativa(grupo.inicio) }}</h2>
              <span class="agenda-day__date">{{ formatFechaMedia(grupo.inicio) }}</span>
            </header>
            <ul class="agenda-day__list">
              <li v-for="evento in grupo.eventos" :key="evento.id">
                <AgendaEventItem
                  :evento="evento"
                  :expediente-id="
                    evento.expedienteRef ? expedienteIdPorRef.get(evento.expedienteRef) : undefined
                  "
                  mostrar-acciones
                  @editar="editarEvento(evento)"
                  @eliminar="eventoAEliminar = evento"
                />
              </li>
            </ul>
          </section>
        </template>

        <div v-else class="card">
          <EmptyState
            :icono="CalendarPlus"
            titulo="No hay actuaciones próximas"
            descripcion="Registra una vista, un plazo o una reunión para verla en la agenda."
          >
            <button type="button" class="btn btn--primary" @click="nuevaActuacion">
              <CalendarPlus :size="17" aria-hidden="true" />
              Nueva actuación
            </button>
          </EmptyState>
        </div>
      </div>

      <aside class="agenda-side" aria-label="Resumen de la agenda">
        <section class="card agenda-summary" aria-labelledby="resumen-agenda">
          <div class="agenda-summary__head">
            <h2 id="resumen-agenda" class="card__title">Resumen</h2>
            <p class="card__subtitle">Próximos 30 días</p>
          </div>
          <ul class="agenda-summary__list">
            <li v-for="item in resumen" :key="item.tipo" class="agenda-summary__row">
              <span class="agenda-summary__label">
                <span class="agenda-summary__icon" :class="`agenda-summary__icon--${item.tono}`">
                  <component :is="ICONOS_TIPO[item.tipo]" :size="16" aria-hidden="true" />
                </span>
                {{ item.label }}
              </span>
              <span class="count-pill">{{ item.total }}</span>
            </li>
          </ul>
          <p class="agenda-summary__foot">
            {{ eventos.length }} actuaci{{ eventos.length === 1 ? 'ón' : 'ones' }} programada{{ eventos.length === 1 ? '' : 's' }} en total
          </p>
        </section>
      </aside>
    </div>

    <BaseModal
      :open="eventoAEliminar !== null"
      title="Eliminar actuación"
      @close="eventoAEliminar = null"
    >
      <h2 class="modal__title">Eliminar actuación</h2>
      <p class="modal__desc">
        Se eliminará «{{ eventoAEliminar?.titulo }}» de la agenda. Esta acción no se puede deshacer.
      </p>
      <div class="form-actions">
        <button
          type="button"
          class="btn btn--secondary"
          :disabled="eliminandoEvento"
          @click="eventoAEliminar = null"
        >
          Cancelar
        </button>
        <button
          type="button"
          class="btn btn--danger"
          :disabled="eliminandoEvento"
          @click="confirmarEliminarEvento"
        >
          {{ eliminandoEvento ? 'Eliminando…' : 'Eliminar actuación' }}
        </button>
      </div>
    </BaseModal>
  </div>
</template>

<style scoped>
.agenda-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  gap: 22px;
  align-items: start;
}

.agenda-main {
  min-width: 0;
}

.agenda-day + .agenda-day {
  margin-top: 24px;
}

.agenda-day__header {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 10px;
  margin: 0 0 10px 2px;
}

.agenda-day__label {
  font-size: 16px;
  font-weight: 650;
  letter-spacing: -0.01em;
  color: var(--color-navy-950);
}

.agenda-day__date {
  font-size: 13px;
  color: var(--color-text-muted);
}

.agenda-day__list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.agenda-side {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.agenda-summary {
  padding: 20px;
}

.agenda-summary__head {
  padding-bottom: 12px;
  border-bottom: 1px solid var(--color-border);
}

.agenda-summary__list {
  padding: 6px 0;
}

.agenda-summary__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 9px 0;
}

.agenda-summary__label {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  font-size: 14px;
  font-weight: 500;
  color: var(--color-text-secondary);
}

.agenda-summary__icon {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 6px;
}

.agenda-summary__icon--info {
  background: var(--color-blue-50);
  color: var(--color-blue-700);
}

.agenda-summary__icon--warning {
  background: var(--color-amber-50);
  color: var(--color-amber-700);
}

.agenda-summary__icon--success {
  background: var(--color-green-50);
  color: var(--color-green-700);
}

.agenda-summary__icon--neutral {
  background: var(--color-slate-100);
  color: var(--color-text-secondary);
}

.agenda-summary__foot {
  padding-top: 12px;
  border-top: 1px solid var(--color-border);
  font-size: 13px;
  color: var(--color-text-muted);
}

@media (max-width: 1100px) {
  .agenda-layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>

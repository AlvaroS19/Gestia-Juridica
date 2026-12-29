<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  AlertCircle,
  ArrowLeft,
  CalendarPlus,
  Clock,
  MapPin,
  Pencil,
  SearchX,
  Trash2,
  Upload,
} from '@lucide/vue'
import PageHeader from '../components/ui/PageHeader.vue'
import AppBadge from '../components/ui/AppBadge.vue'
import EmptyState from '../components/ui/EmptyState.vue'
import BaseModal from '../components/ui/BaseModal.vue'
import ListaDocumentos from '../components/documentos/ListaDocumentos.vue'
import AnalisisExpedienteIA from '../components/ia/AnalisisExpedienteIA.vue'
import { useDatosStore } from '../stores/datos'
import { useSessionStore } from '../stores/session'
import { useUiStore } from '../stores/ui'
import { formatFechaCorta, formatHora } from '../utils/format'
import {
  ESTADO_EXPEDIENTE_META,
  MATERIA_LABELS,
  TIPO_EVENTO_META,
} from '../utils/labels'
import type { EventoAgenda } from '../types'

const route = useRoute()
const router = useRouter()
const datos = useDatosStore()
const session = useSessionStore()
const ui = useUiStore()

const expedienteId = computed(() => String(route.params.id ?? ''))
const expediente = computed(() => datos.expedientePorId(expedienteId.value))
const resumen = computed(() =>
  datos.expedientesResumen.find((item) => item.id === expedienteId.value),
)
const cliente = computed(() =>
  expediente.value ? datos.clientePorId(expediente.value.clienteId) : undefined,
)

const documentos = computed(() =>
  expediente.value
    ? datos.documentos
        .filter((documento) => documento.expedienteRef === expediente.value?.referencia)
        .sort((a, b) => new Date(b.fechaSubida).getTime() - new Date(a.fechaSubida).getTime())
    : [],
)

const actuaciones = computed(() =>
  expediente.value
    ? datos.eventos
        .filter((evento) => evento.expedienteRef === expediente.value?.referencia)
        .sort((a, b) => new Date(a.inicio).getTime() - new Date(b.inicio).getTime())
    : [],
)

const confirmarEliminarAbierto = ref(false)
const errorEliminar = ref('')
const eliminando = ref(false)
const eventoAEliminar = ref<EventoAgenda | null>(null)
const eliminandoEvento = ref(false)

function editarExpediente(): void {
  if (expediente.value) ui.abrirFormulario('expediente', { id: expediente.value.id })
}

function subirDocumento(): void {
  if (expediente.value) {
    ui.abrirFormulario('documento', { contexto: { expedienteId: expediente.value.id } })
  }
}

function nuevaActuacion(): void {
  if (expediente.value) {
    ui.abrirFormulario('evento', { contexto: { expedienteId: expediente.value.id } })
  }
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

async function eliminarExpediente(): Promise<void> {
  if (!expediente.value || eliminando.value) return
  eliminando.value = true
  errorEliminar.value = ''
  const referencia = expediente.value.referencia
  const resultado = await datos.eliminarExpediente(expediente.value.id)
  eliminando.value = false
  if (!resultado.ok) {
    errorEliminar.value = resultado.error ?? 'No se pudo eliminar el expediente.'
    return
  }
  confirmarEliminarAbierto.value = false
  ui.mostrarToast(`Expediente ${referencia} eliminado.`)
  router.push('/expedientes')
}
</script>

<template>
  <div class="page">
    <RouterLink to="/expedientes" class="back-link">
      <ArrowLeft :size="16" aria-hidden="true" />
      Volver a expedientes
    </RouterLink>

    <template v-if="expediente">
      <PageHeader
        :titulo="expediente.titulo"
        :descripcion="`${expediente.referencia} · ${MATERIA_LABELS[expediente.materia]} · ${expediente.clienteNombre}`"
      >
        <template #actions>
          <button type="button" class="btn btn--secondary" @click="editarExpediente">
            <Pencil :size="16" aria-hidden="true" />
            Editar
          </button>
          <button type="button" class="btn btn--secondary" @click="subirDocumento">
            <Upload :size="16" aria-hidden="true" />
            Subir documento
          </button>
          <button type="button" class="btn btn--primary" @click="nuevaActuacion">
            <CalendarPlus :size="17" aria-hidden="true" />
            Nueva actuación
          </button>
        </template>
      </PageHeader>

      <div class="detail-grid">
        <div class="detail-main">
          <AnalisisExpedienteIA
            :expediente-id="expediente.id"
            :disponible="session.esNube"
          />

          <section class="card" aria-labelledby="exp-documentos-titulo">
            <header class="card__header">
              <div>
                <h2 id="exp-documentos-titulo" class="card__title">Documentos</h2>
                <p class="card__subtitle">
                  {{ documentos.length }} documento{{ documentos.length === 1 ? '' : 's' }} en este expediente
                </p>
              </div>
            </header>

            <div v-if="documentos.length > 0" class="card__body card__body--flush">
              <ListaDocumentos :documentos="documentos" :mostrar-cliente="false" :mostrar-expediente="false" />
            </div>
            <EmptyState
              v-else
              :icono="SearchX"
              titulo="Sin documentos"
              descripcion="Sube escritos, contratos o pruebas para tenerlos vinculados al expediente."
            >
              <button type="button" class="btn btn--primary" @click="subirDocumento">
                <Upload :size="17" aria-hidden="true" />
                Subir documento
              </button>
            </EmptyState>
          </section>

          <section class="card" aria-labelledby="exp-actuaciones-titulo">
            <header class="card__header">
              <div>
                <h2 id="exp-actuaciones-titulo" class="card__title">Actuaciones</h2>
                <p class="card__subtitle">Vistas, plazos y reuniones vinculados</p>
              </div>
              <button type="button" class="btn btn--secondary btn--sm" @click="nuevaActuacion">
                <CalendarPlus :size="15" aria-hidden="true" />
                Nueva actuación
              </button>
            </header>

            <div v-if="actuaciones.length > 0" class="card__body card__body--flush">
              <ul class="timeline">
                <li v-for="evento in actuaciones" :key="evento.id" class="timeline-row">
                  <div class="timeline-row__date">
                    <strong>{{ formatFechaCorta(evento.inicio) }}</strong>
                    <span>
                      <Clock :size="13" aria-hidden="true" />
                      {{ evento.todoElDia ? 'Todo el día' : formatHora(evento.inicio) }}
                    </span>
                  </div>
                  <div class="timeline-row__body">
                    <div class="timeline-row__top">
                      <AppBadge :tono="TIPO_EVENTO_META[evento.tipo].tono" punto>
                        {{ TIPO_EVENTO_META[evento.tipo].label }}
                      </AppBadge>
                    </div>
                    <h3 class="timeline-row__title">{{ evento.titulo }}</h3>
                    <p v-if="evento.descripcion" class="timeline-row__desc">
                      {{ evento.descripcion }}
                    </p>
                    <p class="timeline-row__meta">
                      <MapPin :size="14" aria-hidden="true" />
                      {{ evento.lugar }}
                    </p>
                  </div>
                  <div class="timeline-row__actions">
                    <button
                      type="button"
                      class="btn btn--ghost btn--sm"
                      :aria-label="`Editar actuación ${evento.titulo}`"
                      @click="editarEvento(evento)"
                    >
                      <Pencil :size="14" aria-hidden="true" />
                      Editar
                    </button>
                    <button
                      type="button"
                      class="btn btn--ghost btn--sm btn--ghost-danger"
                      :aria-label="`Eliminar actuación ${evento.titulo}`"
                      @click="eventoAEliminar = evento"
                    >
                      <Trash2 :size="14" aria-hidden="true" />
                      Eliminar
                    </button>
                  </div>
                </li>
              </ul>
            </div>
            <EmptyState
              v-else
              :icono="CalendarPlus"
              titulo="Sin actuaciones programadas"
              descripcion="Añade una vista, un plazo o una reunión para este expediente."
            >
              <button type="button" class="btn btn--primary" @click="nuevaActuacion">
                <CalendarPlus :size="17" aria-hidden="true" />
                Nueva actuación
              </button>
            </EmptyState>
          </section>
        </div>

        <aside class="detail-side" aria-label="Ficha del expediente">
          <section class="card" aria-labelledby="exp-ficha-titulo">
            <header class="card__header">
              <div>
                <h2 id="exp-ficha-titulo" class="card__title">Ficha del expediente</h2>
                <p class="card__subtitle">{{ expediente.referencia }}</p>
              </div>
              <AppBadge :tono="ESTADO_EXPEDIENTE_META[expediente.estado].tono" punto>
                {{ ESTADO_EXPEDIENTE_META[expediente.estado].label }}
              </AppBadge>
            </header>
            <div class="card__body">
              <dl class="data-list">
                <div class="data-row">
                  <dt>Cliente</dt>
                  <dd>
                    <RouterLink
                      v-if="cliente"
                      :to="`/clientes/${cliente.id}`"
                      class="data-link"
                    >
                      {{ cliente.nombre }}
                    </RouterLink>
                    <span v-else>{{ expediente.clienteNombre }}</span>
                  </dd>
                </div>
                <div class="data-row">
                  <dt>Materia</dt>
                  <dd>{{ MATERIA_LABELS[expediente.materia] }}</dd>
                </div>
                <div class="data-row">
                  <dt>Juzgado o vía de tramitación</dt>
                  <dd>{{ expediente.juzgado }}</dd>
                </div>
                <div class="data-row">
                  <dt>Responsable</dt>
                  <dd>{{ expediente.responsable }}</dd>
                </div>
                <div class="data-row">
                  <dt>Fecha de apertura</dt>
                  <dd>{{ formatFechaCorta(expediente.fechaApertura) }}</dd>
                </div>
                <div v-if="resumen?.proximaActuacion" class="data-row">
                  <dt>Próxima actuación</dt>
                  <dd>
                    {{ formatFechaCorta(resumen.proximaActuacion.inicio) }} ·
                    {{ TIPO_EVENTO_META[resumen.proximaActuacion.tipo].label }}
                  </dd>
                </div>
              </dl>

              <div class="detail-danger">
                <button
                  type="button"
                  class="link-danger"
                  @click="confirmarEliminarAbierto = true"
                >
                  Eliminar expediente
                </button>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </template>

    <EmptyState
      v-else
      :icono="SearchX"
      titulo="Expediente no encontrado"
      descripcion="El expediente no existe o se ha eliminado. Vuelve al listado para consultar los disponibles."
    >
      <RouterLink to="/expedientes" class="btn btn--primary">Ver expedientes</RouterLink>
    </EmptyState>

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
          @click="eventoAEliminar = null"
        >
          Cancelar
        </button>
        <button type="button" class="btn btn--danger" @click="confirmarEliminarEvento">
          Eliminar actuación
        </button>
      </div>
    </BaseModal>

    <BaseModal
      :open="confirmarEliminarAbierto"
      title="Eliminar expediente"
      @close="confirmarEliminarAbierto = false"
    >
      <h2 class="modal__title">Eliminar expediente</h2>
      <p v-if="errorEliminar" class="form-error" role="alert">
        <AlertCircle :size="17" aria-hidden="true" />
        {{ errorEliminar }}
      </p>
      <template v-else>
        <p class="modal__desc">
          Se eliminará el expediente {{ expediente?.referencia }}.
          <template v-if="documentos.length > 0 || actuaciones.length > 0">
            También se eliminarán
            <strong>{{ documentos.length }} documento{{ documentos.length === 1 ? '' : 's' }}</strong>
            y
            <strong>{{ actuaciones.length }} actuación{{ actuaciones.length === 1 ? '' : 'es' }}</strong>
            asociada{{ actuaciones.length === 1 ? '' : 's' }}.
          </template>
          Esta acción no se puede deshacer.
        </p>
      </template>
      <div class="form-actions">
        <button
          type="button"
          class="btn btn--secondary"
          :disabled="eliminando"
          @click="confirmarEliminarAbierto = false"
        >
          {{ errorEliminar ? 'Cerrar' : 'Cancelar' }}
        </button>
        <button
          v-if="!errorEliminar"
          type="button"
          class="btn btn--danger"
          :disabled="eliminando"
          @click="eliminarExpediente"
        >
          {{ eliminando ? 'Eliminando…' : 'Eliminar expediente' }}
        </button>
      </div>
    </BaseModal>
  </div>
</template>

<style scoped>
.back-link {
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  gap: 6px;
  min-height: 36px;
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text-secondary);
}

.back-link:hover {
  color: var(--color-blue-700);
  text-decoration: underline;
}

.detail-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.6fr) minmax(280px, 1fr);
  gap: 20px;
  align-items: start;
}

.detail-main,
.detail-side {
  display: flex;
  flex-direction: column;
  gap: 20px;
  min-width: 0;
}

.data-list {
  display: flex;
  flex-direction: column;
}

.data-row {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 0;
  border-bottom: 1px solid var(--color-border);
}

.data-row:first-child {
  padding-top: 0;
}

.data-row:last-child {
  border-bottom: 0;
}

.data-row dt {
  font-size: 13px;
  font-weight: 500;
  color: var(--color-text-muted);
}

.data-row dd {
  font-size: 14.5px;
  color: var(--color-text);
  overflow-wrap: anywhere;
}

.data-link {
  font-weight: 600;
  color: var(--color-blue-700);
}

.data-link:hover {
  text-decoration: underline;
}

.detail-danger {
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px solid var(--color-border);
}

.timeline {
  display: flex;
  flex-direction: column;
}

.timeline-row {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 16px 20px;
  border-bottom: 1px solid var(--color-border);
}

.timeline-row:last-child {
  border-bottom: 0;
}

.timeline-row__date {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  gap: 3px;
  width: 108px;
}

.timeline-row__date strong {
  font-size: 13.5px;
  font-weight: 650;
  color: var(--color-text);
}

.timeline-row__date span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  color: var(--color-text-muted);
}

.timeline-row__body {
  flex: 1;
  min-width: 0;
}

.timeline-row__title {
  margin-top: 5px;
  font-size: 15px;
  font-weight: 650;
  line-height: 1.35;
  color: var(--color-text);
}

.timeline-row__desc {
  margin-top: 4px;
  font-size: 14px;
  line-height: 1.5;
  color: var(--color-text-secondary);
}

.timeline-row__meta {
  display: flex;
  align-items: flex-start;
  gap: 5px;
  margin-top: 7px;
  font-size: 13px;
  line-height: 1.45;
  color: var(--color-text-muted);
}

.timeline-row__meta svg {
  flex-shrink: 0;
  margin-top: 2px;
}

.timeline-row__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 4px;
  flex-shrink: 0;
  max-width: 190px;
}

@media (max-width: 1000px) {
  .detail-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 720px) {
  .timeline-row {
    flex-wrap: wrap;
    padding: 14px 16px;
  }

  .timeline-row__date {
    width: auto;
    flex-direction: row;
    align-items: center;
    gap: 10px;
  }

  .timeline-row__body {
    flex: 1 1 100%;
  }

  .timeline-row__actions {
    width: 100%;
    max-width: none;
    justify-content: flex-start;
    padding-top: 4px;
  }
}
</style>

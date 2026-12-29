<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import {
  ArrowRight,
  CalendarDays,
  CalendarPlus,
  Clock,
  MapPin,
} from '@lucide/vue'
import QuickActionsCard from '../components/dashboard/QuickActionsCard.vue'
import EmptyState from '../components/ui/EmptyState.vue'
import AppBadge from '../components/ui/AppBadge.vue'
import { useDatosStore } from '../stores/datos'
import { useSessionStore } from '../stores/session'
import { useUiStore } from '../stores/ui'
import { formatFechaLarga, formatHora, formatFechaCorta, diaDelMes, mesCorto, etiquetaDiaRelativa } from '../utils/format'
import {
  ESTADO_EXPEDIENTE_META,
  MATERIA_LABELS,
  TIPO_EVENTO_META,
} from '../utils/labels'

const datos = useDatosStore()
const session = useSessionStore()
const ui = useUiStore()
const { usuario } = storeToRefs(session)

const ahora = new Date()
const saludo =
  ahora.getHours() < 12
    ? 'Buenos días'
    : ahora.getHours() < 20
      ? 'Buenas tardes'
      : 'Buenas noches'
const nombrePila = computed(() => {
  const nombre = usuario.value?.nombre ?? 'equipo'
  return nombre.split(' ')[0] ?? nombre
})
const fechaHoy = formatFechaLarga(ahora)

const proximos = computed(() => datos.proximosEventos.slice(0, 6))
const expedientesEnCurso = computed(() =>
  [...datos.expedientesResumen]
    .filter(
      (expediente) => expediente.estado === 'abierto' || expediente.estado === 'en_tramite',
    )
    .sort((a, b) => new Date(b.fechaApertura).getTime() - new Date(a.fechaApertura).getTime())
    .slice(0, 5),
)
const expedienteIdPorRef = computed(() => {
  const mapa = new Map<string, string>()
  for (const expediente of datos.expedientes) mapa.set(expediente.referencia, expediente.id)
  return mapa
})
const limiteSemana = new Date()
limiteSemana.setHours(23, 59, 59, 999)
limiteSemana.setDate(limiteSemana.getDate() + 7)
const plazosSemana = computed(
  () =>
    datos.proximosEventos.filter(
      (evento) =>
        evento.tipo === 'plazo' && new Date(evento.inicio).getTime() <= limiteSemana.getTime(),
    ).length,
)
const resumenTexto = computed(() => {
  const abiertos = datos.resumen.expedientesAbiertos
  const eventos = datos.proximosEventos.length
  const partes = [
    `${abiertos} expediente${abiertos === 1 ? '' : 's'} en curso`,
    `${eventos} actuaci${eventos === 1 ? 'ón' : 'ones'} próxima${eventos === 1 ? '' : 's'}`,
  ]
  return `${partes[0]} y ${partes[1]}.`
})
</script>

<template>
  <div class="page dashboard">
    <header class="dashboard__hero">
      <div class="dashboard__hero-text">
        <p class="dashboard__date">
          <CalendarDays :size="15" aria-hidden="true" />
          {{ fechaHoy }}
        </p>
        <h1 class="dashboard__title">{{ saludo }}, {{ nombrePila }}</h1>
        <p class="dashboard__lead">{{ resumenTexto }}</p>
      </div>
      <div class="dashboard__hero-actions">
        <button
          type="button"
          class="btn btn--secondary"
          @click="ui.abrirFormulario('cliente')"
        >
          Nuevo cliente
        </button>
        <button
          type="button"
          class="btn btn--primary"
          @click="ui.abrirFormulario('expediente')"
        >
          Nuevo expediente
        </button>
      </div>
    </header>

    <div class="dashboard__grid">
      <div class="dashboard__main">
        <section class="card" aria-labelledby="proximas-titulo">
          <header class="card__header">
            <div>
              <h2 id="proximas-titulo" class="card__title">Próximas actuaciones</h2>
              <p class="card__subtitle">
                <template v-if="plazosSemana > 0">
                  {{ plazosSemana }} plazo{{ plazosSemana === 1 ? '' : 's' }} en los próximos 7 días
                </template>
                <template v-else>Agenda de los próximos días</template>
              </p>
            </div>
            <RouterLink to="/agenda" class="link">
              Ver agenda
              <ArrowRight :size="15" aria-hidden="true" />
            </RouterLink>
          </header>

          <div v-if="proximos.length > 0" class="card__body card__body--flush">
            <ul class="agenda-list">
              <li v-for="evento in proximos" :key="evento.id" class="agenda-row">
                <span class="agenda-row__date" aria-hidden="true">
                  <strong>{{ diaDelMes(evento.inicio) }}</strong>
                  <span>{{ mesCorto(evento.inicio) }}</span>
                </span>
                <div class="agenda-row__body">
                  <div class="agenda-row__top">
                    <AppBadge :tono="TIPO_EVENTO_META[evento.tipo].tono" punto>
                      {{ TIPO_EVENTO_META[evento.tipo].label }}
                    </AppBadge>
                    <span class="agenda-row__when">
                      {{ etiquetaDiaRelativa(evento.inicio) }} ·
                      {{ evento.todoElDia ? 'Todo el día' : formatHora(evento.inicio) }}
                    </span>
                  </div>
                  <h3 class="agenda-row__title">
                    <RouterLink
                      :to="
                        evento.expedienteRef && expedienteIdPorRef.get(evento.expedienteRef)
                          ? `/expedientes/${expedienteIdPorRef.get(evento.expedienteRef)}`
                          : '/agenda'
                      "
                    >
                      {{ evento.titulo }}
                    </RouterLink>
                  </h3>
                  <p class="agenda-row__meta">
                    <span class="agenda-row__meta-item">
                      <MapPin :size="14" aria-hidden="true" />
                      {{ evento.lugar }}
                    </span>
                    <span v-if="evento.expedienteRef" class="agenda-row__meta-item">
                      {{ evento.expedienteRef }}
                      <template v-if="evento.clienteNombre"> · {{ evento.clienteNombre }}</template>
                    </span>
                  </p>
                </div>
              </li>
            </ul>
          </div>

          <EmptyState
            v-else
            :icono="CalendarDays"
            titulo="No hay actuaciones próximas"
            descripcion="Añade una vista, un plazo o una reunión para tenerla a mano en la agenda."
          >
            <button
              type="button"
              class="btn btn--secondary"
              @click="ui.abrirFormulario('evento')"
            >
              <CalendarPlus :size="17" aria-hidden="true" />
              Nueva actuación
            </button>
          </EmptyState>
        </section>

        <section class="card" aria-labelledby="expedientes-titulo">
          <header class="card__header">
            <div>
              <h2 id="expedientes-titulo" class="card__title">Expedientes en curso</h2>
              <p class="card__subtitle">Asuntos abiertos o en trámite</p>
            </div>
            <RouterLink to="/expedientes" class="link">
              Ver todos
              <ArrowRight :size="15" aria-hidden="true" />
            </RouterLink>
          </header>

          <div v-if="expedientesEnCurso.length > 0" class="table-wrap">
            <table class="data-table data-table--compact data-table--stack">
              <thead>
                <tr>
                  <th scope="col">Expediente</th>
                  <th scope="col">Cliente</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Próxima actuación</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="expediente in expedientesEnCurso" :key="expediente.id">
                  <td>
                    <RouterLink :to="`/expedientes/${expediente.id}`" class="cell-link">
                      {{ expediente.titulo }}
                    </RouterLink>
                    <div class="cell-sub">
                      {{ expediente.referencia }} · {{ MATERIA_LABELS[expediente.materia] }}
                    </div>
                  </td>
                  <td data-label="Cliente">
                    <RouterLink :to="`/clientes/${expediente.clienteId}`" class="cell-link cell-link--subtle">
                      {{ expediente.clienteNombre }}
                    </RouterLink>
                  </td>
                  <td data-label="Estado">
                    <AppBadge :tono="ESTADO_EXPEDIENTE_META[expediente.estado].tono" punto>
                      {{ ESTADO_EXPEDIENTE_META[expediente.estado].label }}
                    </AppBadge>
                  </td>
                  <td data-label="Próxima actuación">
                    <template v-if="expediente.proximaActuacion">
                      <div class="cell-primary cell-nowrap">
                        {{ formatFechaCorta(expediente.proximaActuacion.inicio) }}
                      </div>
                      <div class="cell-sub">
                        {{ TIPO_EVENTO_META[expediente.proximaActuacion.tipo].label }}
                      </div>
                    </template>
                    <span v-else class="cell-muted">Sin actuaciones</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <EmptyState
            v-else
            :icono="CalendarDays"
            titulo="No hay expedientes en curso"
            descripcion="Los expedientes abiertos o en trámite aparecerán aquí."
          />
        </section>
      </div>

      <div class="dashboard__side">
        <QuickActionsCard />

        <section class="card" aria-labelledby="resumen-titulo">
          <header class="card__header">
            <div>
              <h2 id="resumen-titulo" class="card__title">Estado del despacho</h2>
              <p class="card__subtitle">Datos actuales de la aplicación</p>
            </div>
          </header>
          <div class="card__body">
            <dl class="summary-list">
              <div class="summary-row">
                <dt><RouterLink to="/clientes">Clientes activos</RouterLink></dt>
                <dd>
                  {{ datos.resumen.clientesActivos }}
                  <span>de {{ datos.resumen.clientesTotal }}</span>
                </dd>
              </div>
              <div class="summary-row">
                <dt><RouterLink to="/expedientes">Expedientes abiertos</RouterLink></dt>
                <dd>{{ datos.resumen.expedientesAbiertos }}</dd>
              </div>
              <div class="summary-row">
                <dt><RouterLink to="/documentos">Documentos</RouterLink></dt>
                <dd>{{ datos.resumen.documentosTotal }}</dd>
              </div>
              <div class="summary-row">
                <dt><RouterLink to="/agenda">Vencimientos (30 días)</RouterLink></dt>
                <dd>{{ datos.resumen.vencimientosProximos }}</dd>
              </div>
            </dl>
            <p class="summary-note">
              <Clock :size="14" aria-hidden="true" />
              {{ datos.esNube ? 'Los cambios se guardan en tu cuenta de Supabase.' : 'Los cambios se guardan solo en este navegador.' }}
            </p>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>

<style scoped>
.dashboard__hero {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px 20px;
}

.dashboard__date {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 13px;
  font-weight: 550;
  color: var(--color-text-muted);
}

.dashboard__date svg {
  color: var(--color-navy-600);
}

.dashboard__title {
  margin-top: 10px;
  font-size: clamp(1.65rem, 2.6vw, 2.05rem);
  font-weight: 700;
  line-height: 1.15;
  letter-spacing: -0.03em;
  color: var(--color-navy-950);
}

.dashboard__lead {
  margin-top: 8px;
  font-size: 15px;
  color: var(--color-text-secondary);
}

.dashboard__hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.dashboard__grid {
  display: grid;
  grid-template-columns: minmax(0, 1.7fr) minmax(300px, 1fr);
  gap: 20px;
  align-items: start;
}

.dashboard__main,
.dashboard__side {
  display: flex;
  flex-direction: column;
  gap: 20px;
  min-width: 0;
}

.agenda-list {
  display: flex;
  flex-direction: column;
}

.agenda-row {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 16px 20px;
  border-bottom: 1px solid var(--color-border);
}

.agenda-row:last-child {
  border-bottom: 0;
}

.agenda-row__date {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 46px;
  height: 50px;
  border: 1px solid #d5e1f0;
  border-radius: 6px;
  background: #f2f7fd;
  line-height: 1.1;
}

.agenda-row__date strong {
  font-size: 17px;
  font-weight: 700;
  color: var(--color-navy-900);
  font-variant-numeric: tabular-nums;
}

.agenda-row__date span {
  margin-top: 2px;
  font-size: 12px;
  font-weight: 650;
  letter-spacing: 0.05em;
  color: var(--color-navy-600);
}

.agenda-row__body {
  flex: 1;
  min-width: 0;
}

.agenda-row__top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
}

.agenda-row__when {
  font-size: 13px;
  font-weight: 500;
  color: var(--color-text-muted);
}

.agenda-row__title {
  margin-top: 6px;
  font-size: 15.5px;
  font-weight: 650;
  line-height: 1.35;
  color: var(--color-text);
}

.agenda-row__title a:hover {
  text-decoration: underline;
}

.agenda-row__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 14px;
  margin-top: 6px;
  font-size: 13px;
  color: var(--color-text-muted);
}

.agenda-row__meta-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.cell-link--subtle {
  font-weight: 500;
  color: var(--color-text-secondary);
}

.cell-link--subtle:hover {
  color: var(--color-blue-700);
  text-decoration: underline;
}

.summary-list {
  display: flex;
  flex-direction: column;
}

.summary-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid var(--color-border);
}

.summary-row:first-child {
  padding-top: 0;
}

.summary-row:last-child {
  border-bottom: 0;
}

.summary-row dt {
  font-size: 14px;
  color: var(--color-text-secondary);
}

.summary-row dt a:hover {
  color: var(--color-blue-700);
  text-decoration: underline;
}

.summary-row dd {
  font-size: 17px;
  font-weight: 700;
  color: var(--color-navy-950);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.summary-row dd span {
  font-size: 13px;
  font-weight: 500;
  color: var(--color-text-muted);
}

.summary-note {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--color-border);
  font-size: 13px;
  line-height: 1.45;
  color: var(--color-text-muted);
}

.summary-note svg {
  flex-shrink: 0;
  margin-top: 2px;
}

@media (max-width: 1180px) {
  .dashboard__grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 640px) {
  .dashboard__hero {
    align-items: flex-start;
  }

  .dashboard__hero-actions {
    width: 100%;
  }

  .dashboard__hero-actions .btn {
    flex: 1;
  }

  .agenda-row {
    padding: 14px 16px;
    gap: 12px;
  }

  .summary-row dd {
    font-size: 16px;
  }
}
</style>

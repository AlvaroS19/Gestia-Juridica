<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  AlertCircle,
  AlertTriangle,
  Info,
  LoaderCircle,
  RefreshCw,
  Sparkles,
} from '@lucide/vue'
import AppBadge from '../ui/AppBadge.vue'
import InfoNotice from '../ui/InfoNotice.vue'
import { analizarExpedienteConIA } from '../../services/ia/analizarExpediente'
import { formatFechaCorta, formatHora } from '../../utils/format'
import { TIPO_EVENTO_META } from '../../utils/labels'
import { separarPorFecha } from '../../utils/actuaciones'
import type {
  AnalisisExpedienteIA,
  BadgeTono,
  PrioridadSugerenciaIA,
} from '../../types'

const props = defineProps<{
  expedienteId: string
  disponible: boolean
}>()

const PRIORIDAD_META: Record<PrioridadSugerenciaIA, { label: string; tono: BadgeTono }> = {
  alta: { label: 'Prioridad alta', tono: 'warning' },
  media: { label: 'Prioridad media', tono: 'info' },
  baja: { label: 'Prioridad baja', tono: 'neutral' },
}

const analisis = ref<AnalisisExpedienteIA | null>(null)
const cargando = ref(false)
const error = ref('')
let secuencia = 0

const textoBoton = computed(() => {
  if (cargando.value) return 'Analizando…'
  return analisis.value ? 'Volver a analizar' : 'Analizar expediente con IA'
})

watch(
  () => props.expedienteId,
  () => {
    secuencia += 1
    analisis.value = null
    error.value = ''
    cargando.value = false
  },
)

const gruposActuaciones = computed(() => {
  if (!analisis.value) return []
  const { pasadas, futuras } = separarPorFecha(
    analisis.value.actuacionesRealizadas,
    new Date(analisis.value.generadoEn),
  )
  return [
    {
      titulo: 'Actuaciones con fecha pasada',
      nota: 'Que la fecha haya pasado no confirma que la actuación se realizara.',
      vacio: 'No constan actuaciones con fecha pasada.',
      actuaciones: pasadas,
    },
    {
      titulo: 'Actuaciones con fecha futura',
      nota: 'Están registradas en la agenda; todavía no han llegado.',
      vacio: 'No constan actuaciones con fecha futura.',
      actuaciones: futuras,
    },
  ]
})

function formatearFechaISO(fecha: string): string {
  const [anio, mes, dia] = fecha.split('-')
  return anio && mes && dia ? `${dia}/${mes}/${anio}` : fecha
}

async function analizar(): Promise<void> {
  if (!props.disponible || cargando.value) return
  const idSolicitud = ++secuencia
  const idExpediente = props.expedienteId
  error.value = ''
  cargando.value = true
  try {
    const resultado = await analizarExpedienteConIA(idExpediente)
    if (idSolicitud !== secuencia || idExpediente !== props.expedienteId) return
    analisis.value = resultado
  } catch (fallo) {
    if (idSolicitud !== secuencia || idExpediente !== props.expedienteId) return
    error.value =
      fallo instanceof Error
        ? fallo.message
        : 'No se pudo completar el análisis con IA. Inténtalo de nuevo.'
  } finally {
    if (idSolicitud === secuencia) cargando.value = false
  }
}
</script>

<template>
  <section
    class="card ia-card"
    aria-labelledby="ia-titulo"
    :aria-busy="cargando ? 'true' : undefined"
  >
    <header class="card__header ia-card__header">
      <div class="ia-card__heading">
        <span class="ia-card__icon" aria-hidden="true">
          <Sparkles :size="18" />
        </span>
        <div>
          <h2 id="ia-titulo" class="card__title">Análisis con IA</h2>
          <p class="card__subtitle">
            Resumen, partes, fechas y próximos pasos a partir de los datos estructurados.
          </p>
        </div>
      </div>
      <button
        type="button"
        class="btn btn--secondary btn--sm"
        :disabled="!disponible || cargando"
        :title="disponible ? undefined : 'Inicia sesión con Supabase para usar el análisis con IA'"
        @click="analizar"
      >
        <LoaderCircle
          v-if="cargando"
          class="ia-spin"
          :size="15"
          aria-hidden="true"
        />
        <RefreshCw v-else-if="analisis" :size="15" aria-hidden="true" />
        <Sparkles v-else :size="15" aria-hidden="true" />
        {{ textoBoton }}
      </button>
    </header>

    <div class="card__body ia-card__body">
      <p v-if="!disponible" class="ia-unavailable">
        <Info :size="17" aria-hidden="true" />
        <span>El análisis con IA solo está disponible al iniciar sesión con Supabase.</span>
      </p>

      <template v-else>
        <p v-if="!analisis && !cargando && !error" class="ia-intro">
          Pulsa «Analizar expediente con IA» para obtener un resumen y posibles próximas
          actuaciones. Solo se usarán los datos estructurados del expediente, el cliente y sus
          actuaciones; no se leen archivos adjuntos y no se modifica ningún dato.
        </p>

        <div
          v-if="cargando && !analisis"
          class="ia-loading"
          role="status"
          aria-live="polite"
        >
          <span class="ia-spinner" aria-hidden="true"></span>
          <div>
            <strong>Analizando el expediente…</strong>
            <p>Esto puede tardar unos segundos. No se modifican datos.</p>
          </div>
        </div>

        <div v-if="error" class="form-error ia-error" role="alert">
          <AlertCircle :size="17" aria-hidden="true" />
          <span>{{ error }}</span>
        </div>

        <div v-if="analisis" class="ia-result" aria-live="polite">
          <div class="ia-meta">
            <AppBadge tono="info">Generado por IA</AppBadge>
            <span>
              {{ analisis.modelo }} · {{ formatFechaCorta(analisis.generadoEn) }}
              {{ formatHora(analisis.generadoEn) }}
            </span>
            <span v-if="cargando" class="ia-updating" role="status">Actualizando…</span>
          </div>

          <InfoNotice class="ia-disclaimer" tono="neutral">
            <strong>Revisión profesional necesaria.</strong>
            {{ analisis.aviso }}
          </InfoNotice>

          <div v-if="analisis.advertencias.length > 0" class="ia-warnings" role="status">
            <p v-for="advertencia in analisis.advertencias" :key="advertencia">
              <AlertTriangle :size="15" aria-hidden="true" />
              <span>{{ advertencia }}</span>
            </p>
          </div>

          <section class="ia-section">
            <h3 class="ia-section__title">Resumen del asunto</h3>
            <p class="ia-text">{{ analisis.resumen }}</p>
          </section>

          <section class="ia-section">
            <h3 class="ia-section__title">Partes implicadas y datos disponibles</h3>
            <ul v-if="analisis.partes.length > 0" class="ia-parties">
              <li v-for="parte in analisis.partes" :key="parte.nombre" class="ia-party">
                <div class="ia-party__head">
                  <strong>{{ parte.nombre }}</strong>
                  <AppBadge tono="neutral">{{ parte.rol }}</AppBadge>
                </div>
                <dl v-if="parte.datosRelevantes.length > 0" class="ia-party__data">
                  <div v-for="dato in parte.datosRelevantes" :key="dato.etiqueta">
                    <dt>{{ dato.etiqueta }}</dt>
                    <dd>{{ dato.valor }}</dd>
                  </div>
                </dl>
              </li>
            </ul>
            <p v-else class="ia-empty">No constan datos de partes disponibles.</p>
          </section>

          <section class="ia-section">
            <h3 class="ia-section__title">Fechas importantes</h3>
            <ul v-if="analisis.fechasImportantes.length > 0" class="ia-dates">
              <li
                v-for="item in analisis.fechasImportantes"
                :key="`${item.fecha}-${item.descripcion}`"
                class="ia-date"
              >
                <time :datetime="item.fecha">{{ formatearFechaISO(item.fecha) }}</time>
                <div>
                  <p>{{ item.descripcion }}</p>
                  <span class="ia-date__source">Origen: {{ item.origen }}</span>
                </div>
              </li>
            </ul>
            <p v-else class="ia-empty">
              No se han identificado fechas relevantes en los datos disponibles.
            </p>
          </section>

          <section v-for="grupo in gruposActuaciones" :key="grupo.titulo" class="ia-section">
            <h3 class="ia-section__title">{{ grupo.titulo }}</h3>
            <p class="ia-date__source">{{ grupo.nota }}</p>
            <ul v-if="grupo.actuaciones.length > 0" class="ia-actions">
              <li
                v-for="actuacion in grupo.actuaciones"
                :key="actuacion.id"
                class="ia-action"
              >
                <div class="ia-action__date">
                  <strong>{{ formatFechaCorta(actuacion.inicio) }}</strong>
                  <span>
                    {{ actuacion.todoElDia ? 'Todo el día' : formatHora(actuacion.inicio) }}
                  </span>
                </div>
                <div class="ia-action__body">
                  <AppBadge :tono="TIPO_EVENTO_META[actuacion.tipo].tono" punto>
                    {{ TIPO_EVENTO_META[actuacion.tipo].label }}
                  </AppBadge>
                  <p class="ia-action__title">{{ actuacion.titulo }}</p>
                  <p v-if="actuacion.descripcion" class="ia-text">{{ actuacion.descripcion }}</p>
                  <p class="ia-action__place">{{ actuacion.lugar }}</p>
                </div>
              </li>
            </ul>
            <p v-else class="ia-empty">{{ grupo.vacio }}</p>
          </section>

          <section class="ia-section ia-suggestions">
            <h3 class="ia-section__title">Posibles próximas actuaciones sugeridas</h3>
            <p class="ia-suggestions__note">
              Sugerencias generadas por IA. No son actuaciones registradas, plazos confirmados ni
              fechas inventadas.
            </p>
            <ul
              v-if="analisis.proximasActuacionesSugeridas.length > 0"
              class="ia-suggestion-list"
            >
              <li
                v-for="(sugerencia, indice) in analisis.proximasActuacionesSugeridas"
                :key="`${indice}-${sugerencia.sugerencia}`"
                class="ia-suggestion"
              >
                <AppBadge :tono="PRIORIDAD_META[sugerencia.prioridad].tono">
                  {{ PRIORIDAD_META[sugerencia.prioridad].label }}
                </AppBadge>
                <p class="ia-suggestion__title">{{ sugerencia.sugerencia }}</p>
                <p class="ia-suggestion__reason">
                  <strong>Motivo:</strong> {{ sugerencia.motivo }}
                </p>
              </li>
            </ul>
            <p v-else class="ia-empty">No se han generado próximas actuaciones sugeridas.</p>
          </section>

          <section v-if="analisis.informacionFaltante.length > 0" class="ia-section">
            <h3 class="ia-section__title">Información que podría ser útil</h3>
            <ul class="ia-missing">
              <li v-for="item in analisis.informacionFaltante" :key="item">{{ item }}</li>
            </ul>
          </section>
        </div>
      </template>
    </div>
  </section>
</template>

<style scoped>
.ia-card {
  border-color: #cfdcf2;
}

.ia-card__header {
  align-items: flex-start;
  flex-wrap: wrap;
}

.ia-card__heading {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  min-width: 0;
}

.ia-card__icon {
  display: inline-grid;
  place-items: center;
  flex-shrink: 0;
  width: 34px;
  height: 34px;
  border-radius: 8px;
  background: var(--color-blue-50);
  color: var(--color-blue-700);
}

.ia-card__body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.ia-intro,
.ia-unavailable {
  margin: 0;
  font-size: 14px;
  line-height: 1.55;
  color: var(--color-text-secondary);
}

.ia-unavailable {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px;
  border: 1px solid var(--color-border);
  border-radius: 6px;
  background: var(--color-surface-muted);
}

.ia-unavailable svg {
  flex-shrink: 0;
  margin-top: 2px;
  color: var(--color-text-muted);
}

.ia-loading {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 14px;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  background: var(--color-surface-muted);
}

.ia-loading strong {
  display: block;
  font-size: 14px;
  color: var(--color-text);
}

.ia-loading p {
  margin-top: 2px;
  font-size: 13.5px;
  color: var(--color-text-muted);
}

.ia-spinner {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
  margin-top: 1px;
  border: 2px solid var(--color-blue-100);
  border-top-color: var(--color-blue-700);
  border-radius: 50%;
  animation: ia-giro 700ms linear infinite;
}

.ia-spin {
  animation: ia-giro 900ms linear infinite;
}

@keyframes ia-giro {
  to {
    transform: rotate(360deg);
  }
}

.ia-error {
  margin: 0;
}

.ia-result {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.ia-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 10px;
  font-size: 12.5px;
  color: var(--color-text-muted);
}

.ia-updating {
  font-weight: 600;
  color: var(--color-blue-700);
}

.ia-disclaimer {
  margin: 0;
}

.ia-warnings {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  border: 1px solid #fde7b0;
  border-radius: 6px;
  background: var(--color-amber-50);
  color: var(--color-amber-700);
  font-size: 13.5px;
}

.ia-warnings p {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  margin: 0;
}

.ia-warnings svg {
  flex-shrink: 0;
  margin-top: 2px;
}

.ia-section {
  padding-top: 16px;
  border-top: 1px solid var(--color-border);
}

.ia-section__title {
  margin: 0 0 8px;
  font-size: 14px;
  font-weight: 650;
  letter-spacing: -0.005em;
  color: var(--color-text);
}

.ia-text {
  margin: 0;
  font-size: 14.5px;
  line-height: 1.6;
  color: var(--color-text-secondary);
  white-space: pre-line;
  overflow-wrap: anywhere;
}

.ia-empty {
  margin: 0;
  font-size: 13.5px;
  color: var(--color-text-muted);
  font-style: italic;
}

.ia-parties {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.ia-party {
  padding: 12px 14px;
  border: 1px solid var(--color-border);
  border-radius: 7px;
  background: var(--color-surface-muted);
}

.ia-party__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
}

.ia-party__head strong {
  font-size: 14.5px;
  color: var(--color-text);
}

.ia-party__data {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 8px 16px;
  margin: 0;
}

.ia-party__data div {
  min-width: 0;
}

.ia-party__data dt {
  font-size: 12px;
  font-weight: 500;
  color: var(--color-text-muted);
}

.ia-party__data dd {
  margin: 1px 0 0;
  font-size: 13.5px;
  color: var(--color-text);
  overflow-wrap: anywhere;
}

.ia-dates,
.ia-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.ia-date,
.ia-action {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.ia-date time {
  flex-shrink: 0;
  width: 92px;
  padding-top: 1px;
  font-size: 13px;
  font-weight: 650;
  color: var(--color-navy-800);
  font-variant-numeric: tabular-nums;
}

.ia-date p {
  margin: 0;
  font-size: 14px;
  line-height: 1.5;
  color: var(--color-text);
}

.ia-date__source {
  display: block;
  margin-top: 2px;
  font-size: 12.5px;
  color: var(--color-text-muted);
}

.ia-action__date {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  gap: 2px;
  width: 108px;
}

.ia-action__date strong {
  font-size: 13px;
  font-weight: 650;
  color: var(--color-text);
}

.ia-action__date span {
  font-size: 12.5px;
  color: var(--color-text-muted);
}

.ia-action__body {
  min-width: 0;
}

.ia-action__title {
  margin: 5px 0 0;
  font-size: 14.5px;
  font-weight: 650;
  line-height: 1.4;
  color: var(--color-text);
}

.ia-action__place {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--color-text-muted);
}

.ia-suggestions {
  padding: 14px;
  border: 1px solid #fde7b0;
  border-radius: 7px;
  background: var(--color-amber-50);
}

.ia-suggestions__note {
  margin: 0 0 10px;
  font-size: 12.5px;
  line-height: 1.45;
  color: var(--color-amber-700);
}

.ia-suggestion-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.ia-suggestion {
  padding-top: 12px;
  border-top: 1px solid #f5d88f;
}

.ia-suggestion:first-child {
  padding-top: 0;
  border-top: 0;
}

.ia-suggestion__title {
  margin: 6px 0 0;
  font-size: 14px;
  font-weight: 650;
  line-height: 1.45;
  color: var(--color-text);
}

.ia-suggestion__reason {
  margin: 3px 0 0;
  font-size: 13.5px;
  line-height: 1.5;
  color: var(--color-text-secondary);
}

.ia-missing {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-left: 18px;
  list-style: disc;
}

.ia-missing li {
  font-size: 13.5px;
  line-height: 1.5;
  color: var(--color-text-secondary);
}

@media (prefers-reduced-motion: reduce) {
  .ia-spinner,
  .ia-spin {
    animation: none;
  }
}

@media (max-width: 720px) {
  .ia-card__header {
    align-items: stretch;
  }

  .ia-card__header .btn {
    width: 100%;
  }

  .ia-date,
  .ia-action {
    flex-direction: column;
    gap: 4px;
  }

  .ia-date time {
    width: auto;
  }

  .ia-action__date {
    flex-direction: row;
    align-items: center;
    gap: 8px;
    width: auto;
  }
}
</style>

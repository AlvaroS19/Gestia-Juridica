<script setup lang="ts">
import { computed, ref } from 'vue'
import { ChevronRight, FolderPlus, SearchX } from '@lucide/vue'
import PageHeader from '../components/ui/PageHeader.vue'
import SearchField from '../components/ui/SearchField.vue'
import EmptyState from '../components/ui/EmptyState.vue'
import AppBadge from '../components/ui/AppBadge.vue'
import { useDatosStore } from '../stores/datos'
import { useUiStore } from '../stores/ui'
import { useSearchQuery } from '../composables/useSearchQuery'
import { normalizar } from '../utils/text'
import { formatFechaCorta, formatHora } from '../utils/format'
import {
  ESTADO_EXPEDIENTE_META,
  ESTADOS_EXPEDIENTE,
  MATERIA_LABELS,
  MATERIAS,
  TIPO_EVENTO_META,
} from '../utils/labels'
import type { EstadoExpediente, Materia } from '../types'

const datos = useDatosStore()
const ui = useUiStore()
const busqueda = useSearchQuery()
const estado = ref<'todos' | EstadoExpediente>('todos')
const materia = ref<'todas' | Materia>('todas')

const filtrados = computed(() => {
  const termino = normalizar(busqueda.value)
  return datos.expedientesResumen.filter((expediente) => {
    const texto = normalizar(
      `${expediente.referencia} ${expediente.titulo} ${expediente.clienteNombre} ${expediente.juzgado} ${expediente.responsable} ${MATERIA_LABELS[expediente.materia]}`,
    )
    const coincideTexto = termino.length === 0 || texto.includes(termino)
    const coincideEstado = estado.value === 'todos' || expediente.estado === estado.value
    const coincideMateria = materia.value === 'todas' || expediente.materia === materia.value
    return coincideTexto && coincideEstado && coincideMateria
  })
})

const hayFiltros = computed(
  () =>
    busqueda.value.trim().length > 0 || estado.value !== 'todos' || materia.value !== 'todas',
)

function limpiarFiltros(): void {
  busqueda.value = ''
  estado.value = 'todos'
  materia.value = 'todas'
}

function nuevoExpediente(): void {
  ui.abrirFormulario('expediente')
}
</script>

<template>
  <div class="page">
    <PageHeader
      titulo="Expedientes"
      descripcion="Seguimiento de los asuntos del despacho y de sus próximas actuaciones."
    >
      <template #actions>
        <button type="button" class="btn btn--primary" @click="nuevoExpediente">
          <FolderPlus :size="17" aria-hidden="true" />
          Nuevo expediente
        </button>
      </template>
    </PageHeader>

    <section class="card" aria-label="Listado de expedientes">
      <div class="card__toolbar">
        <SearchField
          v-model="busqueda"
          class="toolbar__search"
          placeholder="Buscar por referencia, asunto, cliente o juzgado…"
          aria-label="Buscar expedientes"
        />
        <div class="toolbar__filters">
          <label class="sr-only" for="filtro-estado-expediente">Filtrar por estado</label>
          <select id="filtro-estado-expediente" v-model="estado" class="select toolbar__select">
            <option value="todos">Todos los estados</option>
            <option v-for="opcion in ESTADOS_EXPEDIENTE" :key="opcion" :value="opcion">
              {{ ESTADO_EXPEDIENTE_META[opcion].label }}
            </option>
          </select>

          <label class="sr-only" for="filtro-materia-expediente">Filtrar por materia</label>
          <select id="filtro-materia-expediente" v-model="materia" class="select toolbar__select">
            <option value="todas">Todas las materias</option>
            <option v-for="opcion in MATERIAS" :key="opcion" :value="opcion">
              {{ MATERIA_LABELS[opcion] }}
            </option>
          </select>

          <button
            v-if="hayFiltros"
            type="button"
            class="btn btn--ghost btn--sm"
            @click="limpiarFiltros"
          >
            Limpiar
          </button>
        </div>
        <p class="toolbar__count">
          {{ filtrados.length }} de {{ datos.expedientes.length }} expedientes
        </p>
      </div>

      <div v-if="filtrados.length > 0" class="table-wrap">
        <table class="data-table data-table--stack">
          <thead>
            <tr>
              <th scope="col">Expediente</th>
              <th scope="col">Cliente</th>
              <th scope="col">Estado</th>
              <th scope="col">Próxima actuación</th>
              <th scope="col" class="hide-lg">Responsable</th>
              <th scope="col" class="col-action">Acciones</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="expediente in filtrados" :key="expediente.id">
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
                    {{ TIPO_EVENTO_META[expediente.proximaActuacion.tipo].label }} ·
                    {{
                      expediente.proximaActuacion.todoElDia
                        ? 'Todo el día'
                        : formatHora(expediente.proximaActuacion.inicio)
                    }}
                  </div>
                </template>
                <span v-else class="cell-muted">Sin actuaciones</span>
              </td>
              <td class="hide-lg cell-nowrap" data-label="Responsable">
                {{ expediente.responsable }}
              </td>
              <td class="col-action" data-label="Acciones">
                <RouterLink
                  :to="`/expedientes/${expediente.id}`"
                  class="row-link"
                  :aria-label="`Ver ficha del expediente ${expediente.referencia}`"
                >
                  Ver ficha
                  <ChevronRight :size="15" aria-hidden="true" />
                </RouterLink>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <EmptyState
        v-else
        :icono="SearchX"
        :titulo="
          datos.expedientes.length === 0
            ? 'Todavía no hay expedientes'
            : 'No hay expedientes que coincidan'
        "
        :descripcion="
          datos.expedientes.length === 0
            ? 'Crea el primer expediente y vincúlalo a un cliente del despacho.'
            : 'Prueba a cambiar la búsqueda o a ajustar los filtros de estado y materia.'
        "
      >
        <button v-if="hayFiltros" type="button" class="btn btn--secondary" @click="limpiarFiltros">
          Limpiar filtros
        </button>
        <button v-else type="button" class="btn btn--primary" @click="nuevoExpediente">
          <FolderPlus :size="17" aria-hidden="true" />
          Nuevo expediente
        </button>
      </EmptyState>
    </section>
  </div>
</template>

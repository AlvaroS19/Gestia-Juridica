<script setup lang="ts">
import { computed, ref } from 'vue'
import { ChevronRight, SearchX, UserPlus } from '@lucide/vue'
import PageHeader from '../components/ui/PageHeader.vue'
import SearchField from '../components/ui/SearchField.vue'
import EmptyState from '../components/ui/EmptyState.vue'
import AppBadge from '../components/ui/AppBadge.vue'
import { useDatosStore } from '../stores/datos'
import { useUiStore } from '../stores/ui'
import { useSearchQuery } from '../composables/useSearchQuery'
import { iniciales, normalizar } from '../utils/text'
import {
  CLIENTE_ESTADO_META,
  CLIENTE_TIPO_LABELS,
  CLIENTE_TIPO_PLURAL,
  CLIENTE_TIPOS,
} from '../utils/labels'
import type { ClienteEstado, ClienteTipo } from '../types'

const datos = useDatosStore()
const ui = useUiStore()
const busqueda = useSearchQuery()
const tipo = ref<'todos' | ClienteTipo>('todos')
const estado = ref<'todos' | ClienteEstado>('todos')

const filtrados = computed(() => {
  const termino = normalizar(busqueda.value)
  return datos.clientes.filter((cliente) => {
    const texto = normalizar(
      `${cliente.nombre} ${cliente.nif} ${cliente.email} ${cliente.ciudad} ${cliente.telefono}`,
    )
    const coincideTexto = termino.length === 0 || texto.includes(termino)
    const coincideTipo = tipo.value === 'todos' || cliente.tipo === tipo.value
    const coincideEstado = estado.value === 'todos' || cliente.estado === estado.value
    return coincideTexto && coincideTipo && coincideEstado
  })
})

const hayFiltros = computed(
  () => busqueda.value.trim().length > 0 || tipo.value !== 'todos' || estado.value !== 'todos',
)

function limpiarFiltros(): void {
  busqueda.value = ''
  tipo.value = 'todos'
  estado.value = 'todos'
}

function nuevoCliente(): void {
  ui.abrirFormulario('cliente')
}
</script>

<template>
  <div class="page">
    <PageHeader
      titulo="Clientes"
      descripcion="Fichas de clientes del despacho, datos de contacto y expedientes asociados."
    >
      <template #actions>
        <button type="button" class="btn btn--primary" @click="nuevoCliente">
          <UserPlus :size="17" aria-hidden="true" />
          Nuevo cliente
        </button>
      </template>
    </PageHeader>

    <section class="card" aria-label="Listado de clientes">
      <div class="card__toolbar">
        <SearchField
          v-model="busqueda"
          class="toolbar__search"
          placeholder="Buscar por nombre, NIF, email o ciudad…"
          aria-label="Buscar clientes"
        />
        <div class="toolbar__filters">
          <label class="sr-only" for="filtro-tipo-cliente">Filtrar por tipo de cliente</label>
          <select id="filtro-tipo-cliente" v-model="tipo" class="select toolbar__select">
            <option value="todos">Todos los tipos</option>
            <option v-for="opcion in CLIENTE_TIPOS" :key="opcion" :value="opcion">
              {{ CLIENTE_TIPO_PLURAL[opcion] }}
            </option>
          </select>
          <label class="sr-only" for="filtro-estado-cliente">Filtrar por estado</label>
          <select id="filtro-estado-cliente" v-model="estado" class="select toolbar__select">
            <option value="todos">Todos los estados</option>
            <option value="activo">Activos</option>
            <option value="inactivo">Inactivos</option>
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
        <p class="toolbar__count">{{ filtrados.length }} de {{ datos.clientes.length }} clientes</p>
      </div>

      <div v-if="filtrados.length > 0" class="table-wrap">
        <table class="data-table data-table--stack">
          <thead>
            <tr>
              <th scope="col">Cliente</th>
              <th scope="col" class="hide-lg">NIF</th>
              <th scope="col">Contacto</th>
              <th scope="col" class="hide-md">Ciudad</th>
              <th scope="col" class="col-center">Expedientes</th>
              <th scope="col">Estado</th>
              <th scope="col" class="col-action">Acciones</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="cliente in filtrados" :key="cliente.id">
              <td>
                <div class="entity-cell">
                  <span
                    class="avatar"
                    :class="cliente.tipo === 'empresa' ? 'avatar--navy' : 'avatar--blue'"
                    aria-hidden="true"
                  >
                    {{ iniciales(cliente.nombre) }}
                  </span>
                  <div>
                    <RouterLink :to="`/clientes/${cliente.id}`" class="cell-link">
                      {{ cliente.nombre }}
                    </RouterLink>
                    <div class="cell-sub">{{ CLIENTE_TIPO_LABELS[cliente.tipo] }}</div>
                  </div>
                </div>
              </td>
              <td class="hide-lg cell-nowrap" data-label="NIF">{{ cliente.nif }}</td>
              <td data-label="Contacto">
                <div>{{ cliente.email }}</div>
                <div class="cell-sub">{{ cliente.telefono }}</div>
              </td>
              <td class="hide-md" data-label="Ciudad">{{ cliente.ciudad }}</td>
              <td class="col-center" data-label="Expedientes">
                <span class="count-pill">{{ cliente.expedientesActivos }}</span>
              </td>
              <td data-label="Estado">
                <AppBadge :tono="CLIENTE_ESTADO_META[cliente.estado].tono" punto>
                  {{ CLIENTE_ESTADO_META[cliente.estado].label }}
                </AppBadge>
              </td>
              <td class="col-action" data-label="Acciones">
                <RouterLink
                  :to="`/clientes/${cliente.id}`"
                  class="row-link"
                  :aria-label="`Ver ficha de ${cliente.nombre}`"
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
        :titulo="datos.clientes.length === 0 ? 'Todavía no hay clientes' : 'No hay clientes que coincidan'"
        :descripcion="
          datos.clientes.length === 0
            ? 'Crea la primera ficha de cliente para empezar a organizar expedientes.'
            : 'Prueba a cambiar la búsqueda o los filtros seleccionados.'
        "
      >
        <button v-if="hayFiltros" type="button" class="btn btn--secondary" @click="limpiarFiltros">
          Limpiar filtros
        </button>
        <button v-else type="button" class="btn btn--primary" @click="nuevoCliente">
          <UserPlus :size="17" aria-hidden="true" />
          Nuevo cliente
        </button>
      </EmptyState>
    </section>
  </div>
</template>

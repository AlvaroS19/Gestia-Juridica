<script setup lang="ts">
import { computed, ref, type Component } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowUpRight, Briefcase, FileText, Search, Users, X } from '@lucide/vue'
import { buscarGlobal } from '../../services/search.service'
import { useDatosStore } from '../../stores/datos'
import { useClickOutside, useEscape } from '../../composables/useDismiss'
import type { SearchResult, SearchResultGrupo } from '../../types'

const router = useRouter()
const datos = useDatosStore()
const root = ref<HTMLElement | null>(null)
const consulta = ref('')
const panelAbierto = ref(false)

const ICONOS_GRUPO: Record<SearchResultGrupo, Component> = {
  Clientes: Users,
  Expedientes: Briefcase,
  Documentos: FileText,
}

const ORDEN_GRUPOS: SearchResultGrupo[] = ['Clientes', 'Expedientes', 'Documentos']

const resultados = computed<SearchResult[]>(() =>
  buscarGlobal(consulta.value, {
    clientes: datos.clientes,
    expedientes: datos.expedientes,
    documentos: datos.documentos,
  }),
)

const grupos = computed(() =>
  ORDEN_GRUPOS.map((nombre) => ({
    nombre,
    resultados: resultados.value.filter((resultado) => resultado.grupo === nombre),
  })).filter((grupo) => grupo.resultados.length > 0),
)

const panelVisible = computed(
  () => panelAbierto.value && consulta.value.trim().length >= 2,
)

function iconoGrupo(grupo: SearchResultGrupo): Component {
  return ICONOS_GRUPO[grupo]
}

function alEnfocar(): void {
  if (consulta.value.trim().length >= 2) panelAbierto.value = true
}

function alEscribir(): void {
  panelAbierto.value = consulta.value.trim().length >= 2
}

function cerrar(): void {
  panelAbierto.value = false
}

function limpiar(): void {
  consulta.value = ''
  panelAbierto.value = false
}

function seleccionar(resultado: SearchResult): void {
  consulta.value = ''
  panelAbierto.value = false
  router.push(resultado.destino)
}

function abrirPrimero(): void {
  const primero = resultados.value[0]
  if (primero) seleccionar(primero)
}

useClickOutside(root, cerrar)
useEscape(cerrar)
</script>

<template>
  <form ref="root" class="topbar-search" role="search" @submit.prevent="abrirPrimero">
    <Search class="topbar-search__icon" :size="17" aria-hidden="true" />
    <input
      v-model="consulta"
      type="search"
      class="input topbar-search__input"
      placeholder="Buscar clientes, expedientes o documentos…"
      aria-label="Buscar en Gestia Jurídica"
      autocomplete="off"
      @focus="alEnfocar"
      @input="alEscribir"
    />
    <button
      v-if="consulta.length > 0"
      type="button"
      class="topbar-search__clear"
      aria-label="Limpiar búsqueda"
      @click="limpiar"
    >
      <X :size="15" aria-hidden="true" />
    </button>

    <div v-if="panelVisible" class="topbar-search__panel">
      <template v-if="resultados.length > 0">
        <template v-for="grupo in grupos" :key="grupo.nombre">
          <p class="topbar-search__group-label">{{ grupo.nombre }}</p>
          <ul>
            <li v-for="resultado in grupo.resultados" :key="resultado.id">
              <button
                type="button"
                class="topbar-search__result"
                @click="seleccionar(resultado)"
              >
                <span class="topbar-search__result-icon">
                  <component :is="iconoGrupo(resultado.grupo)" :size="16" aria-hidden="true" />
                </span>
                <span class="topbar-search__result-text">
                  <span class="topbar-search__result-title">{{ resultado.titulo }}</span>
                  <span class="topbar-search__result-sub">{{ resultado.subtitulo }}</span>
                </span>
                <ArrowUpRight
                  class="topbar-search__result-arrow"
                  :size="15"
                  aria-hidden="true"
                />
              </button>
            </li>
          </ul>
        </template>
        <p class="topbar-search__hint">Pulsa Intro para abrir el primer resultado</p>
      </template>
      <p v-else class="topbar-search__empty" role="status">
        Sin resultados para «{{ consulta.trim() }}»
      </p>
    </div>
  </form>
</template>

<style scoped>
.topbar-search {
  position: relative;
  width: 100%;
}

.topbar-search__icon {
  position: absolute;
  left: 13px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--color-text-muted);
  pointer-events: none;
}

.topbar-search__input {
  padding-left: 38px;
  padding-right: 38px;
  border-color: transparent;
  background: var(--color-surface-muted);
}

.topbar-search__input:hover {
  border-color: var(--color-border);
  background: var(--color-slate-100);
}

.topbar-search__input:focus {
  border-color: var(--color-blue-600);
  background: var(--color-surface);
}

.topbar-search__clear {
  position: absolute;
  right: 7px;
  top: 50%;
  transform: translateY(-50%);
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--color-text-muted);
}

.topbar-search__clear:hover {
  background: var(--color-slate-100);
  color: var(--color-text);
}

.topbar-search__panel {
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  right: 0;
  z-index: 70;
  max-height: 420px;
  padding: 8px;
  overflow-y: auto;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  box-shadow: var(--shadow-lg);
}

.topbar-search__group-label {
  padding: 8px 10px 4px;
  font-size: 12.5px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--color-text-muted);
}

.topbar-search__result {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 9px 10px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  text-align: left;
  transition: background-color var(--transition);
}

.topbar-search__result:hover,
.topbar-search__result:focus-visible {
  background: #f4f7fb;
}

.topbar-search__result-icon {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  border-radius: 6px;
  background: var(--color-slate-100);
  color: var(--color-navy-700);
}

.topbar-search__result-text {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
}

.topbar-search__result-title {
  overflow: hidden;
  font-size: 14.5px;
  font-weight: 600;
  color: var(--color-text);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.topbar-search__result-sub {
  overflow: hidden;
  font-size: 13px;
  color: var(--color-text-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.topbar-search__result-arrow {
  color: var(--color-text-soft);
}

.topbar-search__empty {
  padding: 20px 12px;
  font-size: 14px;
  color: var(--color-text-muted);
  text-align: center;
}

.topbar-search__hint {
  margin-top: 4px;
  padding: 8px 10px 4px;
  border-top: 1px solid var(--color-border);
  font-size: 12.5px;
  color: var(--color-text-muted);
}
</style>

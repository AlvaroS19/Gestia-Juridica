<script setup lang="ts">
import { computed, ref, type Component } from 'vue'
import {
  Download,
  Eye,
  FileImage,
  FileSpreadsheet,
  FileText,
  Pencil,
  Trash2,
} from '@lucide/vue'
import BaseModal from '../ui/BaseModal.vue'
import AppBadge from '../ui/AppBadge.vue'
import { useDatosStore } from '../../stores/datos'
import { useUiStore } from '../../stores/ui'
import { useArchivoDocumento } from '../../composables/useArchivoDocumento'
import type { Documento, DocumentoFormato } from '../../types'
import { formatBytes, formatFechaCorta } from '../../utils/format'
import {
  DOCUMENTO_CATEGORIA_LABELS,
  DOCUMENTO_FORMATO_LABELS,
} from '../../utils/labels'

const props = withDefaults(
  defineProps<{
    documentos: Documento[]
    mostrarCliente?: boolean
    mostrarExpediente?: boolean
  }>(),
  { mostrarCliente: true, mostrarExpediente: true },
)

const datos = useDatosStore()
const ui = useUiStore()
const { aviso, abrir, descargar, cerrarAviso } = useArchivoDocumento()
const documentoAEliminar = ref<Documento | null>(null)
const eliminando = ref(false)

const ICONOS: Record<DocumentoFormato, Component> = {
  pdf: FileText,
  docx: FileText,
  xlsx: FileSpreadsheet,
  jpg: FileImage,
}

const expedienteIdPorRef = computed(() => {
  const mapa = new Map<string, string>()
  for (const expediente of datos.expedientes) mapa.set(expediente.referencia, expediente.id)
  return mapa
})

function editar(documento: Documento): void {
  ui.abrirFormulario('documento', { id: documento.id })
}

async function confirmarEliminar(): Promise<void> {
  if (!documentoAEliminar.value || eliminando.value) return
  eliminando.value = true
  const documento = documentoAEliminar.value
  try {
    await datos.eliminarDocumento(documento.id)
    documentoAEliminar.value = null
    ui.mostrarToast(`Documento «${documento.nombre}» eliminado.`)
  } catch (error) {
    ui.mostrarToast(
      error instanceof Error ? error.message : 'No se pudo eliminar el documento.',
      'error',
    )
  } finally {
    eliminando.value = false
  }
}
</script>

<template>
  <div>
    <ul class="docs-list">
      <li v-for="documento in props.documentos" :key="documento.id" class="doc-row">
        <span class="doc-row__icon" :class="`doc-row__icon--${documento.formato}`" aria-hidden="true">
          <component :is="ICONOS[documento.formato]" :size="21" :stroke-width="1.8" />
        </span>

        <div class="doc-row__body">
          <h3 class="doc-row__name">{{ documento.nombre }}</h3>
          <div class="doc-row__meta">
            <AppBadge tono="neutral">
              {{ DOCUMENTO_CATEGORIA_LABELS[documento.categoria] }}
            </AppBadge>
            <template v-if="mostrarExpediente">
              <RouterLink
                v-if="expedienteIdPorRef.get(documento.expedienteRef)"
                :to="`/expedientes/${expedienteIdPorRef.get(documento.expedienteRef)}`"
                class="doc-row__link"
              >
                {{ documento.expedienteRef }}
              </RouterLink>
              <span v-else>{{ documento.expedienteRef }}</span>
            </template>
            <RouterLink
              v-if="mostrarCliente"
              :to="{
                path: '/clientes',
                query: { q: documento.clienteNombre },
              }"
              class="doc-row__link"
            >
              {{ documento.clienteNombre }}
            </RouterLink>
            <span>{{ DOCUMENTO_FORMATO_LABELS[documento.formato] }} · {{ formatBytes(documento.tamanoBytes) }}</span>
            <span>{{ formatFechaCorta(documento.fechaSubida) }}</span>
            <span>Subido por {{ documento.subidoPor }}</span>
            <span v-if="!documento.archivoDisponible" class="doc-row__status">
              Sin archivo asociado
            </span>
          </div>
        </div>

        <div class="doc-row__actions">
          <button
            type="button"
            class="btn btn--secondary btn--sm"
            :aria-label="`Abrir ${documento.nombre}`"
            @click="abrir(documento)"
          >
            <Eye :size="15" aria-hidden="true" />
            Abrir
          </button>
          <button
            v-if="documento.archivoDisponible"
            type="button"
            class="btn btn--secondary btn--sm"
            :aria-label="`Descargar ${documento.nombre}`"
            @click="descargar(documento)"
          >
            <Download :size="15" aria-hidden="true" />
            Descargar
          </button>
          <button
            type="button"
            class="btn btn--ghost btn--sm"
            :aria-label="`Editar ${documento.nombre}`"
            @click="editar(documento)"
          >
            <Pencil :size="15" aria-hidden="true" />
            Editar
          </button>
          <button
            type="button"
            class="btn btn--ghost btn--sm btn--ghost-danger"
            :aria-label="`Eliminar ${documento.nombre}`"
            @click="documentoAEliminar = documento"
          >
            <Trash2 :size="15" aria-hidden="true" />
            Eliminar
          </button>
        </div>
      </li>
    </ul>

    <BaseModal
      :open="aviso !== null"
      title="Archivo no disponible"
      @close="cerrarAviso"
    >
      <h2 class="modal__title">Archivo no disponible</h2>
      <p class="modal__desc">{{ aviso }}</p>
      <div class="form-actions">
        <button type="button" class="btn btn--primary" @click="cerrarAviso">Entendido</button>
      </div>
    </BaseModal>

    <BaseModal
      :open="documentoAEliminar !== null"
      title="Eliminar documento"
      @close="documentoAEliminar = null"
    >
      <h2 class="modal__title">Eliminar documento</h2>
      <p class="modal__desc">
        Se eliminará «{{ documentoAEliminar?.nombre }}» y su archivo asociado
        {{ datos.esNube ? 'de tu cuenta de Supabase' : 'de este navegador' }}. Esta acción no se
        puede deshacer.
      </p>
      <div class="form-actions">
        <button
          type="button"
          class="btn btn--secondary"
          :disabled="eliminando"
          @click="documentoAEliminar = null"
        >
          Cancelar
        </button>
        <button
          type="button"
          class="btn btn--danger"
          :disabled="eliminando"
          @click="confirmarEliminar"
        >
          {{ eliminando ? 'Eliminando…' : 'Eliminar documento' }}
        </button>
      </div>
    </BaseModal>
  </div>
</template>

<style scoped>
.docs-list {
  display: flex;
  flex-direction: column;
}

.doc-row {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 16px 20px;
  border-bottom: 1px solid var(--color-border);
}

.doc-row:last-child {
  border-bottom: 0;
}

.doc-row__icon {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 40px;
  height: 40px;
  border-radius: 6px;
}

.doc-row__icon--pdf {
  background: var(--color-blue-50);
  color: var(--color-blue-700);
}

.doc-row__icon--docx {
  background: #eaf0f8;
  color: var(--color-navy-800);
}

.doc-row__icon--xlsx {
  background: var(--color-green-50);
  color: var(--color-green-700);
}

.doc-row__icon--jpg {
  background: #e8f7f1;
  color: #0f766e;
}

.doc-row__body {
  flex: 1;
  min-width: 0;
}

.doc-row__name {
  font-size: 15px;
  font-weight: 650;
  line-height: 1.4;
  color: var(--color-text);
  overflow-wrap: anywhere;
}

.doc-row__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
  margin-top: 6px;
  font-size: 13px;
  line-height: 1.45;
  color: var(--color-text-muted);
}

.doc-row__link {
  font-weight: 600;
  color: var(--color-blue-700);
}

.doc-row__link:hover {
  color: var(--color-navy-900);
  text-decoration: underline;
}

.doc-row__status {
  font-weight: 600;
  color: var(--color-amber-700);
}

.doc-row__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 6px;
  flex-shrink: 0;
  max-width: 290px;
}

@media (max-width: 900px) {
  .doc-row {
    flex-wrap: wrap;
  }

  .doc-row__body {
    flex: 1 1 240px;
  }

  .doc-row__actions {
    width: 100%;
    max-width: none;
    justify-content: flex-start;
    padding-left: 54px;
  }
}

@media (max-width: 640px) {
  .doc-row {
    padding: 14px 16px;
    gap: 11px;
  }

  .doc-row__actions {
    padding-left: 0;
  }

  .doc-row__actions .btn {
    flex: 1 1 auto;
  }
}
</style>

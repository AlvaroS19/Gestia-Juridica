<script setup lang="ts">
import { computed, ref } from 'vue'
import { AlertCircle, RefreshCw, SearchX, Upload } from '@lucide/vue'
import PageHeader from '../components/ui/PageHeader.vue'
import SearchField from '../components/ui/SearchField.vue'
import EmptyState from '../components/ui/EmptyState.vue'
import InfoNotice from '../components/ui/InfoNotice.vue'
import BaseModal from '../components/ui/BaseModal.vue'
import ListaDocumentos from '../components/documentos/ListaDocumentos.vue'
import { useDatosStore } from '../stores/datos'
import { useSessionStore } from '../stores/session'
import { useUiStore } from '../stores/ui'
import { useSearchQuery } from '../composables/useSearchQuery'
import { RepositorioSupabase } from '../services/nube/repositorioSupabase'
import { getSupabaseClient } from '../services/supabase'
import {
  completarDocumentosDemo,
  esDocumentoDemoPendiente,
  type ResumenDocumentosDemo,
} from '../services/demo/completarDocumentosDemo'
import { AVISO_DOCUMENTO_FICTICIO } from '../services/demo/generadores'
import { normalizar } from '../utils/text'
import {
  DOCUMENTO_CATEGORIA_LABELS,
  DOCUMENTO_FORMATO_LABELS,
  FORMATOS_DOCUMENTO,
} from '../utils/labels'
import type { DocumentoCategoria, DocumentoFormato } from '../types'

const datos = useDatosStore()
const session = useSessionStore()
const ui = useUiStore()
const busqueda = useSearchQuery()
const formato = ref<'todos' | DocumentoFormato>('todos')
const categoria = ref<'todas' | DocumentoCategoria>('todas')
const confirmarDemo = ref(false)
const generandoDemo = ref(false)
const resultadoDemo = ref<ResumenDocumentosDemo | null>(null)
const errorDemo = ref('')

const pendientesDemo = computed(() =>
  datos.esNube ? datos.documentos.filter(esDocumentoDemoPendiente) : [],
)

const categorias = Object.keys(DOCUMENTO_CATEGORIA_LABELS) as DocumentoCategoria[]

const documentosOrdenados = computed(() =>
  [...datos.documentos].sort(
    (a, b) => new Date(b.fechaSubida).getTime() - new Date(a.fechaSubida).getTime(),
  ),
)

const filtrados = computed(() => {
  const termino = normalizar(busqueda.value)
  return documentosOrdenados.value.filter((documento) => {
    const texto = normalizar(
      `${documento.nombre} ${documento.expedienteRef} ${documento.clienteNombre} ${DOCUMENTO_CATEGORIA_LABELS[documento.categoria]} ${documento.subidoPor}`,
    )
    const coincideTexto = termino.length === 0 || texto.includes(termino)
    const coincideFormato = formato.value === 'todos' || documento.formato === formato.value
    const coincideCategoria =
      categoria.value === 'todas' || documento.categoria === categoria.value
    return coincideTexto && coincideFormato && coincideCategoria
  })
})

const hayFiltros = computed(
  () =>
    busqueda.value.trim().length > 0 ||
    formato.value !== 'todos' ||
    categoria.value !== 'todas',
)

const sinArchivo = computed(
  () => documentosOrdenados.value.filter((documento) => !documento.archivoDisponible).length,
)

function limpiarFiltros(): void {
  busqueda.value = ''
  formato.value = 'todos'
  categoria.value = 'todas'
}

function subirDocumento(): void {
  ui.abrirFormulario('documento')
}

function abrirDemo(): void {
  if (pendientesDemo.value.length === 0) return
  errorDemo.value = ''
  resultadoDemo.value = null
  confirmarDemo.value = true
}

function cerrarDemo(): void {
  if (generandoDemo.value) return
  confirmarDemo.value = false
}

async function completarDemo(): Promise<void> {
  if (generandoDemo.value || !datos.esNube) return
  if (!session.usuarioId) {
    errorDemo.value = 'Inicia sesión de nuevo para completar los archivos de demostración.'
    return
  }
  generandoDemo.value = true
  errorDemo.value = ''
  try {
    const repositorio = new RepositorioSupabase(getSupabaseClient(), session.usuarioId)
    const resumen = await completarDocumentosDemo(datos.documentos, repositorio)
    resultadoDemo.value = resumen
    await datos.recargarNube()
    if (resumen.errores.length > 0) {
      ui.mostrarToast(
        `Archivos demo: ${resumen.adjuntados} adjuntados y ${resumen.errores.length} con error.`,
        'error',
      )
    } else {
      ui.mostrarToast(
        `Archivos demo: ${resumen.adjuntados} adjuntados y ${resumen.omitidos} omitidos.`,
      )
    }
  } catch (error) {
    errorDemo.value =
      error instanceof Error
        ? error.message
        : 'No se pudieron completar los archivos de demostración.'
  } finally {
    generandoDemo.value = false
  }
}
</script>

<template>
  <div class="page">
    <PageHeader
      titulo="Documentos"
      descripcion="Escritos, contratos y pruebas vinculados a los expedientes del despacho."
    >
      <template #actions>
        <button
          v-if="pendientesDemo.length > 0"
          type="button"
          class="btn btn--secondary"
          :disabled="generandoDemo"
          @click="abrirDemo"
        >
          <RefreshCw :size="17" aria-hidden="true" />
          Completar archivos demo ({{ pendientesDemo.length }})
        </button>
        <button type="button" class="btn btn--primary" @click="subirDocumento">
          <Upload :size="17" aria-hidden="true" />
          Subir documento
        </button>
      </template>
    </PageHeader>

    <InfoNotice v-if="sinArchivo > 0" tono="neutral">
      {{ sinArchivo }} documento{{ sinArchivo === 1 ? '' : 's' }} no tiene{{ sinArchivo === 1 ? '' : 'n' }}
      archivo asociado: al intentar abrirlo{{ sinArchivo === 1 ? '' : 's' }} se avisará.
      {{ datos.esNube ? 'Los documentos con archivo se guardan en Supabase Storage.' : 'Los documentos que subas se guardan en este navegador y se pueden abrir o descargar.' }}
    </InfoNotice>
    <InfoNotice v-else-if="datos.documentos.length > 0" tono="neutral">
      {{
        datos.esNube
          ? 'Los documentos se guardan en Supabase Storage y se pueden abrir o descargar desde aquí.'
          : 'Los documentos se guardan solo en este navegador y se pueden abrir o descargar desde aquí.'
      }}
    </InfoNotice>

    <section class="card" aria-label="Listado de documentos">
      <div class="card__toolbar">
        <SearchField
          v-model="busqueda"
          class="toolbar__search"
          placeholder="Buscar por nombre, expediente, cliente o categoría…"
          aria-label="Buscar documentos"
        />
        <div class="toolbar__filters">
          <label class="sr-only" for="filtro-formato-documento">Filtrar por formato</label>
          <select id="filtro-formato-documento" v-model="formato" class="select toolbar__select">
            <option value="todos">Todos los formatos</option>
            <option v-for="opcion in FORMATOS_DOCUMENTO" :key="opcion" :value="opcion">
              {{ DOCUMENTO_FORMATO_LABELS[opcion] }}
            </option>
          </select>
          <label class="sr-only" for="filtro-categoria-documento">Filtrar por categoría</label>
          <select id="filtro-categoria-documento" v-model="categoria" class="select toolbar__select">
            <option value="todas">Todas las categorías</option>
            <option v-for="opcion in categorias" :key="opcion" :value="opcion">
              {{ DOCUMENTO_CATEGORIA_LABELS[opcion] }}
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
          {{ filtrados.length }} de {{ documentosOrdenados.length }} documentos
        </p>
      </div>

      <div v-if="filtrados.length > 0" class="card__body card__body--flush">
        <ListaDocumentos :documentos="filtrados" />
      </div>

      <EmptyState
        v-else
        :icono="SearchX"
        :titulo="
          datos.documentos.length === 0
            ? 'Todavía no hay documentos'
            : 'No hay documentos que coincidan'
        "
        :descripcion="
          datos.documentos.length === 0
            ? 'Sube el primer escrito, contrato o prueba y vincúlalo a un expediente.'
            : 'Prueba con otro nombre, referencia de expediente o cambia los filtros.'
        "
      >
        <button v-if="hayFiltros" type="button" class="btn btn--secondary" @click="limpiarFiltros">
          Limpiar filtros
        </button>
        <button v-else type="button" class="btn btn--primary" @click="subirDocumento">
          <Upload :size="17" aria-hidden="true" />
          Subir documento
        </button>
      </EmptyState>
    </section>

    <BaseModal
      :open="confirmarDemo"
      title="Completar archivos de demostración"
      @close="cerrarDemo"
    >
      <h2 class="modal__title">Completar archivos de demostración</h2>
      <template v-if="!resultadoDemo">
        <p class="modal__desc">
          Se generarán archivos ficticios para los documentos de demostración pendientes
          ({{ pendientesDemo.length }}). Solo se procesan los registros demo conocidos sin archivo
          asociado; no se crearán documentos nuevos ni se sobrescribirán archivos existentes.
        </p>
        <p class="modal__desc">
          Los archivos se subirán al bucket privado con tu sesión autenticada y conservarán el
          nombre, formato y resto de metadatos originales.
        </p>
        <p class="demo-nota">
          Todos los archivos incluirán la leyenda: «{{ AVISO_DOCUMENTO_FICTICIO }}».
        </p>
        <div v-if="errorDemo" class="form-error" role="alert">
          <AlertCircle :size="17" aria-hidden="true" />
          {{ errorDemo }}
        </div>
        <div class="form-actions">
          <button
            type="button"
            class="btn btn--secondary"
            :disabled="generandoDemo"
            @click="cerrarDemo"
          >
            Cancelar
          </button>
          <button
            type="button"
            class="btn btn--primary"
            :disabled="generandoDemo"
            @click="completarDemo"
          >
            <RefreshCw v-if="generandoDemo" :size="15" aria-hidden="true" />
            {{ generandoDemo ? 'Generando y adjuntando…' : 'Generar y adjuntar' }}
          </button>
        </div>
      </template>
      <template v-else>
        <p class="modal__desc">Proceso finalizado.</p>
        <dl class="demo-resumen">
          <div>
            <dt>Adjuntados</dt>
            <dd>{{ resultadoDemo.adjuntados }}</dd>
          </div>
          <div>
            <dt>Omitidos</dt>
            <dd>{{ resultadoDemo.omitidos }}</dd>
          </div>
          <div>
            <dt>Errores</dt>
            <dd>{{ resultadoDemo.errores.length }}</dd>
          </div>
        </dl>
        <ul v-if="resultadoDemo.errores.length > 0" class="demo-errores">
          <li v-for="error in resultadoDemo.errores" :key="error.documentoId">
            {{ error.nombre }}: {{ error.mensaje }}
          </li>
        </ul>
        <div class="form-actions">
          <button type="button" class="btn btn--primary" @click="cerrarDemo">Cerrar</button>
        </div>
      </template>
    </BaseModal>
  </div>
</template>

<style scoped>
.demo-resumen {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin: 16px 0 0;
}

.demo-resumen div {
  padding: 10px;
  border: 1px solid var(--color-border);
  border-radius: 6px;
  background: var(--color-surface-muted);
}

.demo-resumen dt {
  font-size: 13px;
  color: var(--color-text-muted);
}

.demo-resumen dd {
  margin-top: 2px;
  font-size: 20px;
  font-weight: 700;
  color: var(--color-navy-950);
}

.demo-nota {
  margin-top: 12px;
  font-size: 13px;
  line-height: 1.5;
  color: var(--color-text-muted);
}

.demo-errores {
  margin: 12px 0 0 18px;
  font-size: 13.5px;
  line-height: 1.55;
  color: var(--color-amber-700, #92400e);
}
</style>

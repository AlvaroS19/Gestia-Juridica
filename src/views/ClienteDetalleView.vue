<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  AlertCircle,
  ArrowLeft,
  Briefcase,
  ChevronRight,
  FolderPlus,
  Pencil,
  SearchX,
  Upload,
} from '@lucide/vue'
import PageHeader from '../components/ui/PageHeader.vue'
import AppBadge from '../components/ui/AppBadge.vue'
import EmptyState from '../components/ui/EmptyState.vue'
import BaseModal from '../components/ui/BaseModal.vue'
import ListaDocumentos from '../components/documentos/ListaDocumentos.vue'
import { useDatosStore } from '../stores/datos'
import { useUiStore } from '../stores/ui'
import { formatFechaCorta } from '../utils/format'
import {
  CLIENTE_ESTADO_META,
  CLIENTE_TIPO_LABELS,
  ESTADO_EXPEDIENTE_META,
  MATERIA_LABELS,
  TIPO_EVENTO_META,
} from '../utils/labels'

const route = useRoute()
const router = useRouter()
const datos = useDatosStore()
const ui = useUiStore()

const clienteId = computed(() => String(route.params.id ?? ''))
const cliente = computed(() => datos.clientePorId(clienteId.value))
const expedientes = computed(() =>
  datos.expedientesResumen
    .filter((expediente) => expediente.clienteId === clienteId.value)
    .sort((a, b) => new Date(b.fechaApertura).getTime() - new Date(a.fechaApertura).getTime()),
)
const documentos = computed(() => {
  const refs = new Set(expedientes.value.map((expediente) => expediente.referencia))
  return datos.documentos
    .filter((documento) => refs.has(documento.expedienteRef))
    .sort((a, b) => new Date(b.fechaSubida).getTime() - new Date(a.fechaSubida).getTime())
})

const confirmarEliminarAbierto = ref(false)
const errorEliminar = ref('')

function editar(): void {
  if (cliente.value) ui.abrirFormulario('cliente', { id: cliente.value.id })
}

function nuevoExpediente(): void {
  if (cliente.value) {
    ui.abrirFormulario('expediente', { contexto: { clienteId: cliente.value.id } })
  }
}

function subirDocumento(): void {
  if (!cliente.value || expedientes.value.length === 0) return
  const unico = expedientes.value.length === 1 ? expedientes.value[0] : undefined
  ui.abrirFormulario('documento', {
    contexto: { clienteId: cliente.value.id, expedienteId: unico?.id },
  })
}

function abrirConfirmacionEliminar(): void {
  errorEliminar.value = ''
  confirmarEliminarAbierto.value = true
}

async function eliminar(): Promise<void> {
  if (!cliente.value) return
  const resultado = await datos.eliminarCliente(cliente.value.id)
  if (!resultado.ok) {
    errorEliminar.value = resultado.error ?? 'No se pudo eliminar el cliente.'
    return
  }
  const nombre = cliente.value.nombre
  confirmarEliminarAbierto.value = false
  ui.mostrarToast(`Cliente «${nombre}» eliminado.`)
  router.push('/clientes')
}
</script>

<template>
  <div class="page">
    <RouterLink to="/clientes" class="back-link">
      <ArrowLeft :size="16" aria-hidden="true" />
      Volver a clientes
    </RouterLink>

    <template v-if="cliente">
      <PageHeader
        :titulo="cliente.nombre"
        :descripcion="`${CLIENTE_TIPO_LABELS[cliente.tipo]} · ${cliente.nif} · ${cliente.ciudad}`"
      >
        <template #actions>
          <button type="button" class="btn btn--secondary" @click="editar">
            <Pencil :size="16" aria-hidden="true" />
            Editar cliente
          </button>
          <button type="button" class="btn btn--primary" @click="nuevoExpediente">
            <FolderPlus :size="17" aria-hidden="true" />
            Nuevo expediente
          </button>
        </template>
      </PageHeader>

      <div class="detail-grid">
        <div class="detail-main">
          <section class="card" aria-labelledby="detalle-expedientes-titulo">
            <header class="card__header">
              <div>
                <h2 id="detalle-expedientes-titulo" class="card__title">
                  Expedientes del cliente
                </h2>
                <p class="card__subtitle">
                  {{ expedientes.length }} expediente{{ expedientes.length === 1 ? '' : 's' }} vinculado{{ expedientes.length === 1 ? '' : 's' }}
                </p>
              </div>
            </header>

            <div v-if="expedientes.length > 0" class="card__body card__body--flush">
              <div class="table-wrap">
                <table class="data-table data-table--compact data-table--stack">
                  <thead>
                    <tr>
                      <th scope="col">Expediente</th>
                      <th scope="col">Materia</th>
                      <th scope="col">Estado</th>
                      <th scope="col">Próxima actuación</th>
                      <th scope="col" class="col-action">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="expediente in expedientes" :key="expediente.id">
                      <td>
                        <RouterLink :to="`/expedientes/${expediente.id}`" class="cell-link">
                          {{ expediente.titulo }}
                        </RouterLink>
                        <div class="cell-sub">{{ expediente.referencia }}</div>
                      </td>
                      <td data-label="Materia">{{ MATERIA_LABELS[expediente.materia] }}</td>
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
            </div>

            <EmptyState
              v-else
              :icono="Briefcase"
              titulo="Este cliente no tiene expedientes"
              descripcion="Crea un expediente y quedará vinculado automáticamente a su ficha."
            >
              <button type="button" class="btn btn--primary" @click="nuevoExpediente">
                <FolderPlus :size="17" aria-hidden="true" />
                Nuevo expediente
              </button>
            </EmptyState>
          </section>

          <section class="card" aria-labelledby="detalle-documentos-titulo">
            <header class="card__header">
              <div>
                <h2 id="detalle-documentos-titulo" class="card__title">Documentos</h2>
                <p class="card__subtitle">Archivos de los expedientes de este cliente</p>
              </div>
              <button
                v-if="expedientes.length > 0"
                type="button"
                class="btn btn--secondary btn--sm"
                @click="subirDocumento"
              >
                <Upload :size="15" aria-hidden="true" />
                Subir documento
              </button>
            </header>

            <div v-if="documentos.length > 0" class="card__body card__body--flush">
              <ListaDocumentos :documentos="documentos" :mostrar-cliente="false" />
            </div>
            <EmptyState
              v-else
              :icono="SearchX"
              titulo="Sin documentos"
              :descripcion="
                expedientes.length > 0
                  ? 'Los documentos que subas a sus expedientes aparecerán en esta lista.'
                  : 'Crea primero un expediente para poder adjuntar documentos.'
              "
            >
              <button
                v-if="expedientes.length > 0"
                type="button"
                class="btn btn--primary"
                @click="subirDocumento"
              >
                <Upload :size="17" aria-hidden="true" />
                Subir documento
              </button>
              <button v-else type="button" class="btn btn--primary" @click="nuevoExpediente">
                <FolderPlus :size="17" aria-hidden="true" />
                Nuevo expediente
              </button>
            </EmptyState>
          </section>
        </div>

        <aside class="detail-side" aria-label="Datos de contacto">
          <section class="card" aria-labelledby="detalle-contacto-titulo">
            <header class="card__header">
              <div>
                <h2 id="detalle-contacto-titulo" class="card__title">Ficha del cliente</h2>
                <p class="card__subtitle">Contacto e información fiscal</p>
              </div>
              <AppBadge :tono="CLIENTE_ESTADO_META[cliente.estado].tono" punto>
                {{ CLIENTE_ESTADO_META[cliente.estado].label }}
              </AppBadge>
            </header>
            <div class="card__body">
              <dl class="data-list">
                <div class="data-row">
                  <dt>Correo electrónico</dt>
                  <dd><a :href="`mailto:${cliente.email}`">{{ cliente.email }}</a></dd>
                </div>
                <div class="data-row">
                  <dt>Teléfono</dt>
                  <dd><a :href="`tel:${cliente.telefono.replace(/\s/g, '')}`">{{ cliente.telefono }}</a></dd>
                </div>
                <div class="data-row">
                  <dt>NIF / CIF</dt>
                  <dd>{{ cliente.nif }}</dd>
                </div>
                <div class="data-row">
                  <dt>Tipo</dt>
                  <dd>{{ CLIENTE_TIPO_LABELS[cliente.tipo] }}</dd>
                </div>
                <div class="data-row">
                  <dt>Localidad</dt>
                  <dd>{{ cliente.ciudad }}</dd>
                </div>
                <div class="data-row">
                  <dt>Cliente desde</dt>
                  <dd>{{ formatFechaCorta(cliente.fechaAlta) }}</dd>
                </div>
                <div class="data-row">
                  <dt>Expedientes activos</dt>
                  <dd>{{ cliente.expedientesActivos }}</dd>
                </div>
              </dl>

              <div class="detail-danger">
                <button
                  type="button"
                  class="link-danger"
                  @click="abrirConfirmacionEliminar"
                >
                  Eliminar cliente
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
      titulo="Cliente no encontrado"
      descripcion="El cliente no existe o se ha eliminado. Vuelve al listado para consultar los clientes disponibles."
    >
      <RouterLink to="/clientes" class="btn btn--primary">Ver clientes</RouterLink>
    </EmptyState>

    <BaseModal
      :open="confirmarEliminarAbierto"
      title="Eliminar cliente"
      @close="confirmarEliminarAbierto = false"
    >
      <h2 class="modal__title">Eliminar cliente</h2>
      <p v-if="errorEliminar" class="form-error" role="alert">
        <AlertCircle :size="17" aria-hidden="true" />
        {{ errorEliminar }}
      </p>
      <p v-else class="modal__desc">
        Se eliminará la ficha de «{{ cliente?.nombre }}». Esta acción no se puede deshacer.
      </p>
      <div class="form-actions">
        <button
          type="button"
          class="btn btn--secondary"
          @click="confirmarEliminarAbierto = false"
        >
          {{ errorEliminar ? 'Cerrar' : 'Cancelar' }}
        </button>
        <button
          v-if="!errorEliminar"
          type="button"
          class="btn btn--danger"
          @click="eliminar"
        >
          Eliminar cliente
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

.data-row dd a {
  color: var(--color-blue-700);
  font-weight: 500;
}

.data-row dd a:hover {
  text-decoration: underline;
}

.detail-danger {
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px solid var(--color-border);
}

@media (max-width: 1000px) {
  .detail-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>

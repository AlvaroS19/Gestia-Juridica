<script setup lang="ts">
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { AlertCircle, Building2, HardDrive, RefreshCw, Upload, Users } from '@lucide/vue'
import PageHeader from '../components/ui/PageHeader.vue'
import InfoNotice from '../components/ui/InfoNotice.vue'
import AppBadge from '../components/ui/AppBadge.vue'
import BaseModal from '../components/ui/BaseModal.vue'
import { useSessionStore } from '../stores/session'
import { useDatosStore } from '../stores/datos'
import { useUiStore } from '../stores/ui'
import { leerInstantaneaLocal } from '../services/datosLocales'
import { migrarDatosLocales, type ResultadoMigracion } from '../services/nube/migracionLocal'
import { RepositorioSupabase } from '../services/nube/repositorioSupabase'
import { getSupabaseClient } from '../services/supabase'

const session = useSessionStore()
const datos = useDatosStore()
const ui = useUiStore()
const { despacho, equipo, usuario } = storeToRefs(session)

const confirmarRestablecer = ref(false)
const restableciendo = ref(false)
const instantaneaLocal = ref(leerInstantaneaLocal())
const confirmarMigracion = ref(false)
const migrando = ref(false)
const resultadoMigracion = ref<ResultadoMigracion | null>(null)
const errorMigracion = ref('')

const camposDespacho = computed(() => [
  { id: 'despacho-nombre', label: 'Nombre del despacho', valor: despacho.value.nombre },
  { id: 'despacho-nif', label: 'NIF', valor: despacho.value.nif },
  { id: 'despacho-direccion', label: 'Dirección', valor: despacho.value.direccion, ancho: true },
  { id: 'despacho-ciudad', label: 'Ciudad y código postal', valor: despacho.value.ciudad },
  { id: 'despacho-telefono', label: 'Teléfono', valor: despacho.value.telefono },
  { id: 'despacho-email', label: 'Email de contacto', valor: despacho.value.email },
  { id: 'despacho-web', label: 'Sitio web', valor: despacho.value.web },
])

const conteos = computed(() => [
  { label: 'Clientes', valor: datos.clientes.length },
  { label: 'Expedientes', valor: datos.expedientes.length },
  { label: 'Documentos', valor: datos.documentos.length },
  { label: 'Actuaciones', valor: datos.eventos.length },
])

const conteosLocales = computed(() => [
  { label: 'Clientes', valor: instantaneaLocal.value.clientes.length },
  { label: 'Expedientes', valor: instantaneaLocal.value.expedientes.length },
  { label: 'Documentos', valor: instantaneaLocal.value.documentos.length },
  { label: 'Actuaciones', valor: instantaneaLocal.value.eventos.length },
])

const origenLocal = computed(() =>
  instantaneaLocal.value.origen === 'localStorage' ? 'guardados en este navegador' : 'de ejemplo',
)

async function restablecer(): Promise<void> {
  if (restableciendo.value || datos.esNube) return
  restableciendo.value = true
  await datos.restablecerDatos()
  restableciendo.value = false
  confirmarRestablecer.value = false
  ui.mostrarToast('Datos de ejemplo restablecidos.')
}

function abrirMigracion(): void {
  errorMigracion.value = ''
  confirmarMigracion.value = true
}

async function migrar(): Promise<void> {
  if (migrando.value || !datos.esNube) return
  if (!session.usuarioId) {
    errorMigracion.value = 'Inicia sesión de nuevo para importar los datos locales.'
    return
  }
  migrando.value = true
  errorMigracion.value = ''
  try {
    const instantanea = leerInstantaneaLocal()
    const repositorio = new RepositorioSupabase(getSupabaseClient(), session.usuarioId)
    const resultado = await migrarDatosLocales(repositorio, {
      version: 1,
      clientes: instantanea.clientes,
      expedientes: instantanea.expedientes,
      documentos: instantanea.documentos,
      eventos: instantanea.eventos,
    })
    resultadoMigracion.value = resultado
    confirmarMigracion.value = false
    await datos.recargarNube()
    if (resultado.completa) {
      ui.mostrarToast('Datos locales importados en tu cuenta.')
    } else {
      ui.mostrarToast('Importación finalizada con incidencias. Revisa el informe.', 'error')
    }
  } catch (error) {
    errorMigracion.value =
      error instanceof Error ? error.message : 'No se pudo completar la importación.'
  } finally {
    migrando.value = false
  }
}
</script>

<template>
  <div class="page">
    <PageHeader
      titulo="Configuración"
      :descripcion="datos.esNube ? 'Datos del despacho, cuenta y sincronización con Supabase.' : 'Datos del despacho, equipo y almacenamiento local de la aplicación.'"
    />

    <InfoNotice v-if="!datos.esNube" tono="neutral">
      Esta versión funciona sin servidor: la información se guarda solo en este navegador. No hay
      autenticación real ni conexión con servicios externos.
    </InfoNotice>
    <InfoNotice v-else tono="neutral">
      Sesión conectada a Supabase. Los datos de tu cuenta están protegidos por RLS y los archivos
      se guardan en un bucket privado de Supabase Storage.
    </InfoNotice>

    <div v-if="session.errorConfiguracion" class="form-error" role="alert">
      <AlertCircle :size="17" aria-hidden="true" />
      {{ session.errorConfiguracion }}
    </div>
    <div v-if="datos.errorPersistencia" class="form-error" role="alert">
      <AlertCircle :size="17" aria-hidden="true" />
      {{ datos.errorPersistencia }}
    </div>
    <div v-if="datos.errorCarga" class="form-error" role="alert">
      <AlertCircle :size="17" aria-hidden="true" />
      {{ datos.errorCarga }}
      <button type="button" class="btn btn--ghost btn--sm" @click="datos.recargarNube()">
        Reintentar
      </button>
    </div>

    <div class="config-grid">
      <div class="config-main">
        <section class="card" aria-labelledby="config-despacho">
          <header class="card__header">
            <div class="config-title">
              <span class="config-title__icon">
                <Building2 :size="18" aria-hidden="true" />
              </span>
              <div>
                <h2 id="config-despacho" class="card__title">Datos del despacho</h2>
                <p class="card__subtitle">Información fiscal y de contacto de ejemplo</p>
              </div>
            </div>
            <AppBadge tono="neutral">Solo lectura</AppBadge>
          </header>
          <div class="card__body">
            <div class="form-grid">
              <div
                v-for="campo in camposDespacho"
                :key="campo.id"
                class="field"
                :class="{ 'field--full': campo.ancho }"
              >
                <label class="field__label" :for="campo.id">{{ campo.label }}</label>
                <input
                  :id="campo.id"
                  class="input"
                  type="text"
                  :value="campo.valor"
                  disabled
                />
              </div>
            </div>
          </div>
        </section>

        <section class="card" aria-labelledby="config-almacenamiento">
          <header class="card__header">
            <div class="config-title">
              <span class="config-title__icon">
                <HardDrive :size="18" aria-hidden="true" />
              </span>
              <div>
                <h2 id="config-almacenamiento" class="card__title">
                  {{ datos.esNube ? 'Almacenamiento en Supabase' : 'Almacenamiento local' }}
                </h2>
                <p class="card__subtitle">
                  {{ datos.esNube ? 'Datos de tu cuenta autenticada' : 'Datos guardados en este navegador' }}
                </p>
              </div>
            </div>
            <AppBadge tono="success" punto>{{ datos.esNube ? 'Conectado' : 'Activo' }}</AppBadge>
          </header>
          <div class="card__body">
            <p class="config-text">
              <template v-if="datos.esNube">
                Los clientes, expedientes, documentos y actuaciones se leen y escriben en tu
                proyecto de Supabase. Solo tu usuario autenticado puede acceder a sus filas y a sus
                archivos.
              </template>
              <template v-else>
                Los clientes, expedientes, documentos y actuaciones se guardan en este navegador.
                Los archivos que subes se almacenan en el propio dispositivo y no se envían a ningún
                servidor externo.
              </template>
            </p>

            <dl class="storage-grid">
              <div v-for="item in conteos" :key="item.label" class="storage-item">
                <dt>{{ item.label }}</dt>
                <dd>{{ item.valor }}</dd>
              </div>
            </dl>

            <div v-if="!datos.esNube" class="storage-danger">
              <div>
                <p class="storage-danger__title">Restablecer datos de ejemplo</p>
                <p class="storage-danger__desc">
                  Descarta los cambios locales y los archivos subidos, y recupera el conjunto
                  inicial de datos ficticios.
                </p>
              </div>
              <button
                type="button"
                class="btn btn--sm btn--danger-outline"
                @click="confirmarRestablecer = true"
              >
                Restablecer
              </button>
            </div>

            <div v-else class="storage-danger">
              <div>
                <p class="storage-danger__title">Importar datos locales a tu cuenta</p>
                <p class="storage-danger__desc">
                  Copia los datos {{ origenLocal }} que aún no estén en Supabase. La importación es
                  repetible, no borra los datos locales ni los archivos de este navegador y se
                  puede ejecutar de nuevo para reintentar lo que falte.
                </p>
                <p class="migration-local-counts">
                  En este navegador: {{ conteosLocales.map((item) => `${item.valor} ${item.label.toLowerCase()}`).join(' · ') }}
                </p>
              </div>
              <button type="button" class="btn btn--sm btn--primary" @click="abrirMigracion">
                <Upload :size="15" aria-hidden="true" />
                Importar
              </button>
            </div>

            <div v-if="resultadoMigracion" class="migration-report" role="status">
              <p class="migration-report__title">
                {{ resultadoMigracion.completa ? 'Importación completada' : 'Importación completada con incidencias' }}
              </p>
              <ul class="migration-report__list">
                <li>Clientes: {{ resultadoMigracion.clientes.creados }} creados, {{ resultadoMigracion.clientes.existentes }} ya existentes.</li>
                <li>Expedientes: {{ resultadoMigracion.expedientes.creados }} creados, {{ resultadoMigracion.expedientes.existentes }} ya existentes.</li>
                <li>Documentos: {{ resultadoMigracion.documentos.creados }} creados, {{ resultadoMigracion.documentos.existentes }} ya existentes.</li>
                <li>Actuaciones: {{ resultadoMigracion.eventos.creados }} creadas, {{ resultadoMigracion.eventos.existentes }} ya existentes.</li>
                <li>Archivos subidos: {{ resultadoMigracion.archivosSubidos }}. Sin archivo disponible: {{ resultadoMigracion.archivosNoDisponibles }}.</li>
              </ul>
              <ul v-if="resultadoMigracion.incidencias.length > 0" class="migration-report__issues">
                <li v-for="(incidencia, indice) in resultadoMigracion.incidencias" :key="indice">
                  {{ incidencia }}
                </li>
              </ul>
              <p class="migration-report__foot">
                Los datos locales siguen intactos. Puedes volver a importar para reintentar
                incidencias sin duplicar lo ya migrado.
              </p>
            </div>
          </div>
        </section>
      </div>

      <div class="config-side">
        <section class="card" aria-labelledby="config-cuenta">
          <header class="card__header">
            <div class="config-title">
              <span class="config-title__icon">
                <Users :size="18" aria-hidden="true" />
              </span>
              <div>
                <h2 id="config-cuenta" class="card__title">Tu cuenta</h2>
                <p class="card__subtitle">{{ session.esNube ? 'Sesión de Supabase Auth' : 'Sesión de demostración' }}</p>
              </div>
            </div>
          </header>
          <div class="card__body">
            <div class="account-row">
              <span class="avatar avatar--lg" aria-hidden="true">{{ usuario?.iniciales }}</span>
              <div class="account-row__info">
                <p class="account-row__name">{{ usuario?.nombre }}</p>
                <p class="account-row__role">{{ usuario?.rol }}</p>
                <p class="account-row__email">{{ usuario?.email }}</p>
              </div>
            </div>
            <p class="config-note">
              <template v-if="session.esNube">
                Sesión autenticada con Supabase Auth. Cada usuario solo puede leer y modificar sus
                propios datos gracias a las políticas RLS.
              </template>
              <template v-else>
                La sesión es de demostración: no hay autenticación real y esta pantalla no protege
                ningún dato.
              </template>
            </p>
          </div>
        </section>

        <section v-if="!datos.esNube" class="card" aria-labelledby="config-equipo">
          <header class="card__header">
            <div class="config-title">
              <span class="config-title__icon">
                <Users :size="18" aria-hidden="true" />
              </span>
              <div>
                <h2 id="config-equipo" class="card__title">Equipo</h2>
                <p class="card__subtitle">{{ equipo.length }} miembros en el despacho</p>
              </div>
            </div>
          </header>
          <div class="card__body">
            <ul class="team-list">
              <li v-for="miembro in equipo" :key="miembro.email" class="team-row">
                <span class="avatar" aria-hidden="true">{{ miembro.iniciales }}</span>
                <div class="team-row__info">
                  <p class="team-row__name">{{ miembro.nombre }}</p>
                  <p class="team-row__role">{{ miembro.rol }}</p>
                  <p class="team-row__email" :title="miembro.email">{{ miembro.email }}</p>
                </div>
              </li>
            </ul>
          </div>
        </section>
      </div>
    </div>

    <BaseModal
      :open="confirmarRestablecer"
      title="Restablecer datos de ejemplo"
      @close="confirmarRestablecer = false"
    >
      <h2 class="modal__title">Restablecer datos de ejemplo</h2>
      <p class="modal__desc">
        Se eliminarán los cambios que hayas hecho en este navegador y los archivos que hayas
        subido. Se recuperarán los datos ficticios iniciales. Esta acción no se puede deshacer.
      </p>
      <div class="form-actions">
        <button
          type="button"
          class="btn btn--secondary"
          :disabled="restableciendo"
          @click="confirmarRestablecer = false"
        >
          Cancelar
        </button>
        <button
          type="button"
          class="btn btn--danger"
          :disabled="restableciendo"
          @click="restablecer"
        >
          {{ restableciendo ? 'Restableciendo…' : 'Restablecer datos' }}
        </button>
      </div>
    </BaseModal>

    <BaseModal
      :open="confirmarMigracion"
      title="Importar datos locales"
      @close="confirmarMigracion = false"
    >
      <h2 class="modal__title">Importar datos locales</h2>
      <p class="modal__desc">
        Se copiarán en tu cuenta los datos {{ origenLocal }}:
        {{ conteosLocales.map((item) => `${item.valor} ${item.label.toLowerCase()}`).join(', ') }}.
        Los registros ya importados se detectan y no se duplican. Los archivos disponibles en este
        navegador se subirán al bucket privado de Supabase. Tus datos locales no se eliminarán.
      </p>
      <div v-if="errorMigracion" class="form-error" role="alert">
        <AlertCircle :size="17" aria-hidden="true" />
        {{ errorMigracion }}
      </div>
      <div class="form-actions">
        <button
          type="button"
          class="btn btn--secondary"
          :disabled="migrando"
          @click="confirmarMigracion = false"
        >
          Cancelar
        </button>
        <button type="button" class="btn btn--primary" :disabled="migrando" @click="migrar">
          <RefreshCw v-if="migrando" :size="15" aria-hidden="true" />
          {{ migrando ? 'Importando…' : 'Importar en mi cuenta' }}
        </button>
      </div>
    </BaseModal>
  </div>
</template>

<style scoped>
.config-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(300px, 1fr);
  gap: 20px;
  align-items: start;
}

.config-main,
.config-side {
  display: flex;
  flex-direction: column;
  gap: 20px;
  min-width: 0;
}

.config-title {
  display: flex;
  align-items: center;
  gap: 11px;
  min-width: 0;
}

.config-title__icon {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 38px;
  height: 38px;
  border-radius: 6px;
  background: var(--color-blue-50);
  color: var(--color-blue-700);
}

.config-text {
  font-size: 14.5px;
  line-height: 1.6;
  color: var(--color-text-secondary);
}

.storage-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  margin-top: 16px;
}

.storage-item {
  padding: 12px;
  border: 1px solid var(--color-border);
  border-radius: 6px;
  background: var(--color-surface-muted);
}

.storage-item dt {
  font-size: 13px;
  color: var(--color-text-muted);
}

.storage-item dd {
  margin-top: 2px;
  font-size: 20px;
  font-weight: 700;
  color: var(--color-navy-950);
  font-variant-numeric: tabular-nums;
}

.storage-danger {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 18px;
  padding-top: 16px;
  border-top: 1px solid var(--color-border);
}

.storage-danger__title {
  font-size: 14.5px;
  font-weight: 650;
  color: var(--color-text);
}

.storage-danger__desc {
  max-width: 520px;
  margin-top: 2px;
  font-size: 13.5px;
  line-height: 1.5;
  color: var(--color-text-muted);
}

.account-row {
  display: flex;
  align-items: flex-start;
  gap: 13px;
}

.account-row__info {
  min-width: 0;
}

.account-row__name {
  font-size: 16px;
  font-weight: 650;
  color: var(--color-text);
}

.account-row__role {
  margin-top: 1px;
  font-size: 13.5px;
  color: var(--color-text-secondary);
}

.account-row__email {
  margin-top: 3px;
  font-size: 13px;
  color: var(--color-text-muted);
  overflow-wrap: anywhere;
}

.config-note {
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px solid var(--color-border);
  font-size: 13.5px;
  line-height: 1.6;
  color: var(--color-text-muted);
}

.team-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.team-row {
  display: flex;
  align-items: flex-start;
  gap: 11px;
}

.team-row__info {
  min-width: 0;
}

.team-row__name {
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text);
}

.team-row__role {
  font-size: 13px;
  color: var(--color-text-secondary);
}

.team-row__email {
  margin-top: 2px;
  overflow: hidden;
  font-size: 12.5px;
  color: var(--color-text-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.migration-local-counts {
  margin-top: 6px;
  font-size: 13px;
  color: var(--color-text-muted);
}

.migration-report {
  margin-top: 18px;
  padding: 14px 16px;
  border: 1px solid var(--color-border);
  border-radius: 6px;
  background: var(--color-surface-muted);
}

.migration-report__title {
  font-size: 14.5px;
  font-weight: 650;
  color: var(--color-text);
}

.migration-report__list,
.migration-report__issues {
  margin-top: 8px;
  padding-left: 20px;
  font-size: 13.5px;
  line-height: 1.6;
  color: var(--color-text-secondary);
}

.migration-report__issues {
  max-height: 220px;
  overflow-y: auto;
  color: var(--color-amber-700, #92400e);
}

.migration-report__foot {
  margin-top: 10px;
  font-size: 13px;
  color: var(--color-text-muted);
}

@media (max-width: 1100px) {
  .config-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 640px) {
  .storage-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>

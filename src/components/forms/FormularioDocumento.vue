<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { AlertCircle } from '@lucide/vue'
import BaseModal from '../ui/BaseModal.vue'
import { useDatosStore } from '../../stores/datos'
import { useSessionStore } from '../../stores/session'
import type { FormularioContexto } from '../../stores/ui'
import type { Documento, DocumentoCategoria } from '../../types'
import { DOCUMENTO_CATEGORIA_LABELS } from '../../utils/labels'
import { formatBytes } from '../../utils/format'
import {
  MAX_BYTES_ARCHIVO,
  MIME_POR_FORMATO,
  formatoDesdeNombre,
} from '../../utils/archivos'

const props = defineProps<{ documento?: Documento; contexto?: FormularioContexto }>()
const emit = defineEmits<{ cerrado: []; guardado: [mensaje: string] }>()

const datos = useDatosStore()
const session = useSessionStore()
const esEdicion = Boolean(props.documento)

const CATEGORIAS = Object.keys(DOCUMENTO_CATEGORIA_LABELS) as DocumentoCategoria[]

const expedientesOrdenados = computed(() =>
  [...datos.expedientes].sort((a, b) => a.referencia.localeCompare(b.referencia, 'es')),
)

const expedientePorReferencia = props.documento
  ? datos.expedientes.find((expediente) => expediente.referencia === props.documento?.expedienteRef)
  : undefined

const expedienteContexto =
  props.contexto?.expedienteId && datos.expedientePorId(props.contexto.expedienteId)
    ? props.contexto.expedienteId
    : ''
const expedienteDeClienteContexto = props.contexto?.clienteId
  ? [...datos.expedientes]
      .filter((expediente) => expediente.clienteId === props.contexto?.clienteId)
      .sort((a, b) => a.referencia.localeCompare(b.referencia, 'es'))[0]?.id
  : undefined
const expedienteInicial =
  expedientePorReferencia?.id ??
  (expedienteContexto || expedienteDeClienteContexto || datos.expedientes[0]?.id || '')

const formulario = reactive({
  nombre: props.documento?.nombre ?? '',
  categoria: (props.documento?.categoria ?? 'prueba') as DocumentoCategoria,
  expedienteId: expedienteInicial,
})

const archivo = ref<File | null>(null)
const nombreEditado = ref(esEdicion)
const errores = reactive<Record<string, string>>({})
const errorGeneral = ref('')
const guardando = ref(false)

function alSeleccionarArchivo(evento: Event): void {
  const entrada = evento.target as HTMLInputElement
  const seleccionado = entrada.files?.[0] ?? null
  for (const clave of Object.keys(errores)) {
    if (clave === 'archivo') delete errores[clave]
  }
  errorGeneral.value = ''
  if (!seleccionado) {
    archivo.value = null
    return
  }
  if (!formatoDesdeNombre(seleccionado.name)) {
    archivo.value = null
    entrada.value = ''
    errores.archivo = 'Formato no admitido. Usa PDF, DOCX, XLSX o JPG.'
    return
  }
  if (seleccionado.size === 0) {
    archivo.value = null
    entrada.value = ''
    errores.archivo = 'El archivo está vacío.'
    return
  }
  if (seleccionado.size > MAX_BYTES_ARCHIVO) {
    archivo.value = null
    entrada.value = ''
    errores.archivo = `El archivo supera el límite de ${formatBytes(MAX_BYTES_ARCHIVO)}.`
    return
  }
  archivo.value = seleccionado
  if (!props.documento && !nombreEditado.value) {
    formulario.nombre = seleccionado.name
  }
}

function validar(): boolean {
  for (const clave of Object.keys(errores)) delete errores[clave]
  if (formulario.nombre.trim().length < 3) {
    errores.nombre = 'Indica un nombre para el documento.'
  }
  if (!formulario.expedienteId || !datos.expedientePorId(formulario.expedienteId)) {
    errores.expedienteId = 'Selecciona el expediente al que pertenece.'
  }
  if (!props.documento && !archivo.value) {
    errores.archivo = 'Selecciona el archivo que quieres subir.'
  }
  return Object.keys(errores).length === 0
}

function nombreConExtension(nombre: string, formato: Documento['formato']): string {
  const sinExtension = nombre.trim().replace(/\.(pdf|docx|xlsx|jpe?g)$/i, '')
  return `${sinExtension || nombre.trim()}.${formato}`
}

async function guardar(): Promise<void> {
  errorGeneral.value = ''
  if (!validar() || guardando.value) return
  guardando.value = true
  const formato = archivo.value
    ? (formatoDesdeNombre(archivo.value.name) ?? props.documento?.formato ?? 'pdf')
    : (props.documento?.formato ?? 'pdf')
  const nombreFinal = nombreConExtension(formulario.nombre, formato)
  const mimeType = archivo.value
    ? MIME_POR_FORMATO[formato]
    : props.documento?.mimeType
  const subidoPor = session.usuario?.nombre ?? props.documento?.subidoPor ?? 'Usuario'

  try {
    if (props.documento) {
      await datos.editarDocumento(props.documento.id, {
        nombre: nombreFinal,
        formato,
        categoria: formulario.categoria,
        expedienteId: formulario.expedienteId,
        subidoPor,
        mimeType,
        tamanoBytes: archivo.value ? archivo.value.size : props.documento.tamanoBytes,
        archivo: archivo.value,
      })
      emit('guardado', `Documento «${nombreFinal}» actualizado.`)
    } else {
      if (!archivo.value) {
        errores.archivo = 'Selecciona el archivo que quieres subir.'
        return
      }
      await datos.crearDocumento({
        nombre: nombreFinal,
        formato,
        categoria: formulario.categoria,
        tamanoBytes: archivo.value.size,
        expedienteId: formulario.expedienteId,
        subidoPor,
        mimeType,
        archivo: archivo.value,
      })
      emit('guardado', `Documento «${nombreFinal}» subido.`)
    }
  } catch (error) {
    errorGeneral.value =
      error instanceof Error
        ? error.message
        : datos.esNube
          ? 'No se pudo guardar el documento en tu cuenta.'
          : 'No se pudo guardar el documento en este navegador.'
  } finally {
    guardando.value = false
  }
}
</script>

<template>
  <BaseModal
    :open="true"
    :title="esEdicion ? 'Editar documento' : 'Subir documento'"
    @close="emit('cerrado')"
  >
    <h2 class="modal__title">{{ esEdicion ? 'Editar documento' : 'Subir documento' }}</h2>
    <p class="modal__desc">
      {{
        datos.esNube
          ? 'El archivo se guardará en Supabase Storage, en un bucket privado accesible solo desde tu cuenta.'
          : 'El archivo se guarda solo en este navegador, nunca se envía a un servidor externo.'
      }}
    </p>

    <form class="form" novalidate @submit.prevent="guardar">
      <p v-if="datos.expedientes.length === 0" class="form-error" role="alert">
        <AlertCircle :size="17" aria-hidden="true" />
        Necesitas al menos un expediente para asociar el documento. Crea primero un expediente.
      </p>
      <p v-if="errorGeneral" class="form-error" role="alert">
        <AlertCircle :size="17" aria-hidden="true" />
        {{ errorGeneral }}
      </p>

      <div class="form-grid">
        <div class="field field--full">
          <label class="field__label" for="documento-archivo">
            {{
              esEdicion
                ? props.documento?.archivoDisponible
                  ? 'Sustituir archivo (opcional)'
                  : 'Adjuntar archivo'
                : 'Archivo'
            }}
          </label>
          <input
            id="documento-archivo"
            class="input"
            type="file"
            accept=".pdf,.docx,.xlsx,.jpg,.jpeg"
            data-autofocus
            :aria-invalid="errores.archivo ? 'true' : undefined"
            :aria-describedby="errores.archivo ? 'documento-archivo-error' : 'documento-archivo-hint'"
            @change="alSeleccionarArchivo"
          />
          <p id="documento-archivo-hint" class="field__hint">
            PDF, DOCX, XLSX o JPG. Máximo {{ formatBytes(MAX_BYTES_ARCHIVO) }}.
            <template v-if="documento">
              Archivo actual: {{ documento.nombre }}
              ({{ documento.archivoDisponible ? 'disponible' : 'sin archivo asociado' }}).
            </template>
          </p>
          <p v-if="errores.archivo" id="documento-archivo-error" class="field__error">
            {{ errores.archivo }}
          </p>
        </div>

        <div class="field field--full">
          <label class="field__label" for="documento-nombre">Nombre del documento</label>
          <input
            id="documento-nombre"
            v-model="formulario.nombre"
            class="input"
            type="text"
            :aria-invalid="errores.nombre ? 'true' : undefined"
            :aria-describedby="errores.nombre ? 'documento-nombre-error' : 'documento-nombre-hint'"
            @input="nombreEditado = true"
          />
          <p id="documento-nombre-hint" class="field__hint">
            Conserva la extensión del archivo, por ejemplo .pdf o .docx.
          </p>
          <p v-if="errores.nombre" id="documento-nombre-error" class="field__error">
            {{ errores.nombre }}
          </p>
        </div>

        <div class="field">
          <label class="field__label" for="documento-categoria">Categoría</label>
          <select id="documento-categoria" v-model="formulario.categoria" class="select">
            <option v-for="opcion in CATEGORIAS" :key="opcion" :value="opcion">
              {{ DOCUMENTO_CATEGORIA_LABELS[opcion] }}
            </option>
          </select>
        </div>

        <div class="field">
          <label class="field__label" for="documento-expediente">Expediente</label>
          <select
            id="documento-expediente"
            v-model="formulario.expedienteId"
            class="select"
            :disabled="datos.expedientes.length === 0"
            :aria-invalid="errores.expedienteId ? 'true' : undefined"
            :aria-describedby="errores.expedienteId ? 'documento-expediente-error' : undefined"
          >
            <option value="" disabled>Selecciona un expediente</option>
            <option
              v-for="expediente in expedientesOrdenados"
              :key="expediente.id"
              :value="expediente.id"
            >
              {{ expediente.referencia }} · {{ expediente.titulo }}
            </option>
          </select>
          <p v-if="errores.expedienteId" id="documento-expediente-error" class="field__error">
            {{ errores.expedienteId }}
          </p>
        </div>
      </div>

      <div class="form-actions">
        <button
          type="button"
          class="btn btn--secondary"
          :disabled="guardando"
          @click="emit('cerrado')"
        >
          Cancelar
        </button>
        <button
          type="submit"
          class="btn btn--primary"
          :disabled="guardando || datos.expedientes.length === 0"
        >
          {{ guardando ? 'Guardando…' : esEdicion ? 'Guardar cambios' : 'Subir documento' }}
        </button>
      </div>
    </form>
  </BaseModal>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { AlertCircle } from '@lucide/vue'
import BaseModal from '../ui/BaseModal.vue'
import { useDatosStore } from '../../stores/datos'
import { useSessionStore } from '../../stores/session'
import type { FormularioContexto } from '../../stores/ui'
import type { EstadoExpediente, Expediente, Materia } from '../../types'
import {
  ESTADOS_EXPEDIENTE,
  ESTADO_EXPEDIENTE_META,
  MATERIA_LABELS,
  MATERIAS,
} from '../../utils/labels'
import { fechaParaInput, hoyParaInput, isoDesdeFechaHora } from '../../utils/date'

const props = defineProps<{ expediente?: Expediente; contexto?: FormularioContexto }>()
const emit = defineEmits<{ cerrado: []; guardado: [mensaje: string] }>()

const datos = useDatosStore()
const session = useSessionStore()
const esEdicion = Boolean(props.expediente)

const clientesOrdenados = computed(() =>
  [...datos.clientes].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
)
const responsables = computed(() => {
  const nombres = new Set(session.equipo.map((miembro) => miembro.nombre))
  if (props.expediente?.responsable) nombres.add(props.expediente.responsable)
  return Array.from(nombres)
})

const clienteInicial =
  props.expediente?.clienteId ??
  (props.contexto?.clienteId && datos.clientePorId(props.contexto.clienteId)
    ? props.contexto.clienteId
    : '') ??
  datos.clientes[0]?.id ??
  ''

const formulario = reactive({
  titulo: props.expediente?.titulo ?? '',
  clienteId: clienteInicial || (datos.clientes[0]?.id ?? ''),
  materia: (props.expediente?.materia ?? 'laboral') as Materia,
  juzgado: props.expediente?.juzgado ?? '',
  estado: (props.expediente?.estado ?? 'abierto') as EstadoExpediente,
  responsable: props.expediente?.responsable ?? session.usuario?.nombre ?? 'Usuario',
  fechaApertura: fechaParaInput(props.expediente?.fechaApertura ?? new Date().toISOString()),
})

const errores = reactive<Record<string, string>>({})
const errorGeneral = ref('')
const guardando = ref(false)

function validar(): boolean {
  for (const clave of Object.keys(errores)) delete errores[clave]
  if (formulario.titulo.trim().length < 4) {
    errores.titulo = 'Describe el asunto con al menos 4 caracteres.'
  }
  if (!formulario.clienteId || !datos.clientePorId(formulario.clienteId)) {
    errores.clienteId = 'Selecciona el cliente titular del expediente.'
  }
  if (formulario.juzgado.trim().length < 3) {
    errores.juzgado = 'Indica el juzgado o la vía de tramitación.'
  }
  if (!formulario.responsable) errores.responsable = 'Selecciona un responsable.'
  if (!formulario.fechaApertura) errores.fechaApertura = 'Indica la fecha de apertura.'
  return Object.keys(errores).length === 0
}

async function guardar(): Promise<void> {
  errorGeneral.value = ''
  if (!validar() || guardando.value) return
  const datosLimpios = {
    titulo: formulario.titulo.trim(),
    clienteId: formulario.clienteId,
    materia: formulario.materia,
    juzgado: formulario.juzgado.trim(),
    estado: formulario.estado,
    responsable: formulario.responsable,
    fechaApertura: isoDesdeFechaHora(formulario.fechaApertura, '10:00'),
  }
  guardando.value = true
  try {
    if (props.expediente) {
      const actualizado = await datos.editarExpediente(props.expediente.id, datosLimpios)
      emit('guardado', `Expediente ${actualizado.referencia} actualizado.`)
    } else {
      const nuevo = await datos.crearExpediente(datosLimpios)
      emit('guardado', `Expediente ${nuevo.referencia} creado.`)
    }
  } catch (error) {
    errorGeneral.value =
      error instanceof Error ? error.message : 'No se pudo guardar el expediente.'
  } finally {
    guardando.value = false
  }
}
</script>

<template>
  <BaseModal
    :open="true"
    :title="esEdicion ? 'Editar expediente' : 'Nuevo expediente'"
    @close="emit('cerrado')"
  >
    <h2 class="modal__title">{{ esEdicion ? 'Editar expediente' : 'Nuevo expediente' }}</h2>
    <p class="modal__desc">
      <template v-if="esEdicion">
        Referencia {{ expediente?.referencia }}. {{ datos.esNube ? 'Los cambios se guardan en tu cuenta de Supabase.' : 'Los cambios quedan guardados en este navegador.' }}
      </template>
      <template v-else>
        La referencia se asignará automáticamente al guardar.
      </template>
    </p>

    <form class="form" novalidate @submit.prevent="guardar">
      <p v-if="datos.clientes.length === 0" class="form-error" role="alert">
        <AlertCircle :size="17" aria-hidden="true" />
        Necesitas al menos un cliente para crear un expediente. Crea primero la ficha del cliente.
      </p>
      <p v-if="errorGeneral" class="form-error" role="alert">
        <AlertCircle :size="17" aria-hidden="true" />
        {{ errorGeneral }}
      </p>

      <div class="form-grid">
        <div class="field field--full">
          <label class="field__label" for="expediente-titulo">Asunto</label>
          <input
            id="expediente-titulo"
            v-model="formulario.titulo"
            class="input"
            type="text"
            data-autofocus
            :aria-invalid="errores.titulo ? 'true' : undefined"
            :aria-describedby="errores.titulo ? 'expediente-titulo-error' : undefined"
          />
          <p v-if="errores.titulo" id="expediente-titulo-error" class="field__error">
            {{ errores.titulo }}
          </p>
        </div>

        <div class="field">
          <label class="field__label" for="expediente-cliente">Cliente</label>
          <select
            id="expediente-cliente"
            v-model="formulario.clienteId"
            class="select"
            :disabled="datos.clientes.length === 0"
            :aria-invalid="errores.clienteId ? 'true' : undefined"
            :aria-describedby="errores.clienteId ? 'expediente-cliente-error' : undefined"
          >
            <option value="" disabled>Selecciona un cliente</option>
            <option v-for="cliente in clientesOrdenados" :key="cliente.id" :value="cliente.id">
              {{ cliente.nombre }}
            </option>
          </select>
          <p v-if="errores.clienteId" id="expediente-cliente-error" class="field__error">
            {{ errores.clienteId }}
          </p>
        </div>

        <div class="field">
          <label class="field__label" for="expediente-materia">Materia</label>
          <select id="expediente-materia" v-model="formulario.materia" class="select">
            <option v-for="opcion in MATERIAS" :key="opcion" :value="opcion">
              {{ MATERIA_LABELS[opcion] }}
            </option>
          </select>
        </div>

        <div class="field field--full">
          <label class="field__label" for="expediente-juzgado">Juzgado o vía de tramitación</label>
          <input
            id="expediente-juzgado"
            v-model="formulario.juzgado"
            class="input"
            type="text"
            :aria-invalid="errores.juzgado ? 'true' : undefined"
            :aria-describedby="errores.juzgado ? 'expediente-juzgado-error' : undefined"
          />
          <p v-if="errores.juzgado" id="expediente-juzgado-error" class="field__error">
            {{ errores.juzgado }}
          </p>
        </div>

        <div class="field">
          <label class="field__label" for="expediente-estado">Estado</label>
          <select id="expediente-estado" v-model="formulario.estado" class="select">
            <option v-for="opcion in ESTADOS_EXPEDIENTE" :key="opcion" :value="opcion">
              {{ ESTADO_EXPEDIENTE_META[opcion].label }}
            </option>
          </select>
        </div>

        <div class="field">
          <label class="field__label" for="expediente-responsable">Responsable</label>
          <select
            id="expediente-responsable"
            v-model="formulario.responsable"
            class="select"
            :aria-invalid="errores.responsable ? 'true' : undefined"
          >
            <option v-for="nombre in responsables" :key="nombre" :value="nombre">
              {{ nombre }}
            </option>
          </select>
          <p v-if="errores.responsable" class="field__error">{{ errores.responsable }}</p>
        </div>

        <div class="field">
          <label class="field__label" for="expediente-fecha">Fecha de apertura</label>
          <input
            id="expediente-fecha"
            v-model="formulario.fechaApertura"
            class="input"
            type="date"
            :max="hoyParaInput()"
            :aria-invalid="errores.fechaApertura ? 'true' : undefined"
          />
          <p v-if="errores.fechaApertura" class="field__error">{{ errores.fechaApertura }}</p>
        </div>
      </div>

      <div class="form-actions">
        <button type="button" class="btn btn--secondary" :disabled="guardando" @click="emit('cerrado')">Cancelar</button>
        <button type="submit" class="btn btn--primary" :disabled="guardando || datos.clientes.length === 0">
          {{ guardando ? 'Guardando…' : esEdicion ? 'Guardar cambios' : 'Crear expediente' }}
        </button>
      </div>
    </form>
  </BaseModal>
</template>

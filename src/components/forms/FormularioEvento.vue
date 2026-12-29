<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { AlertCircle } from '@lucide/vue'
import BaseModal from '../ui/BaseModal.vue'
import { useDatosStore } from '../../stores/datos'
import type { FormularioContexto } from '../../stores/ui'
import type { EventoAgenda, TipoEvento } from '../../types'
import { TIPO_EVENTO_META, TIPOS_EVENTO } from '../../utils/labels'
import {
  fechaParaInput,
  horaParaInput,
  hoyParaInput,
  isoDesdeFechaHora,
} from '../../utils/date'

const props = defineProps<{ evento?: EventoAgenda; contexto?: FormularioContexto }>()
const emit = defineEmits<{ cerrado: []; guardado: [mensaje: string] }>()

const datos = useDatosStore()
const esEdicion = Boolean(props.evento)

const expedientesOrdenados = computed(() =>
  [...datos.expedientes].sort((a, b) => a.referencia.localeCompare(b.referencia, 'es')),
)

const expedienteDeEvento = props.evento?.expedienteRef
  ? datos.expedientes.find((expediente) => expediente.referencia === props.evento?.expedienteRef)
  : undefined

const expedienteInicial =
  expedienteDeEvento?.id ??
  (props.contexto?.expedienteId && datos.expedientePorId(props.contexto.expedienteId)
    ? props.contexto.expedienteId
    : '')

const formulario = reactive({
  titulo: props.evento?.titulo ?? '',
  tipo: (props.evento?.tipo ?? 'vista') as TipoEvento,
  fecha: props.evento ? fechaParaInput(props.evento.inicio) : hoyParaInput(),
  hora: props.evento ? horaParaInput(props.evento.inicio) : '09:00',
  todoElDia: props.evento?.todoElDia ?? false,
  lugar: props.evento?.lugar ?? '',
  expedienteId: expedienteInicial,
  descripcion: props.evento?.descripcion ?? '',
})

const errores = reactive<Record<string, string>>({})
const errorGeneral = ref('')
const guardando = ref(false)

function validar(): boolean {
  for (const clave of Object.keys(errores)) delete errores[clave]
  if (formulario.titulo.trim().length < 4) {
    errores.titulo = 'Describe la actuación con al menos 4 caracteres.'
  }
  if (!formulario.fecha) {
    errores.fecha = 'Indica la fecha de la actuación.'
  } else if (!esEdicion && formulario.fecha < hoyParaInput()) {
    errores.fecha = 'La fecha debe ser hoy o posterior.'
  }
  if (!formulario.todoElDia && !/^\d{2}:\d{2}$/.test(formulario.hora)) {
    errores.hora = 'Indica la hora de inicio.'
  }
  if (formulario.lugar.trim().length < 2) {
    errores.lugar = 'Indica el lugar o la sede de la actuación.'
  }
  return Object.keys(errores).length === 0
}

async function guardar(): Promise<void> {
  errorGeneral.value = ''
  if (!validar() || guardando.value) return
  const datosLimpios = {
    titulo: formulario.titulo.trim(),
    tipo: formulario.tipo,
    inicio: isoDesdeFechaHora(formulario.fecha, formulario.todoElDia ? '23:59' : formulario.hora),
    todoElDia: formulario.todoElDia,
    lugar: formulario.lugar.trim(),
    expedienteId: formulario.expedienteId || null,
    descripcion: formulario.descripcion.trim(),
  }
  guardando.value = true
  try {
    if (props.evento) {
      await datos.editarEvento(props.evento.id, datosLimpios)
      emit('guardado', 'Actuación actualizada.')
    } else {
      await datos.crearEvento(datosLimpios)
      emit('guardado', 'Actuación añadida a la agenda.')
    }
  } catch (error) {
    errorGeneral.value =
      error instanceof Error ? error.message : 'No se pudo guardar la actuación.'
  } finally {
    guardando.value = false
  }
}
</script>

<template>
  <BaseModal
    :open="true"
    :title="esEdicion ? 'Editar actuación' : 'Nueva actuación'"
    @close="emit('cerrado')"
  >
    <h2 class="modal__title">{{ esEdicion ? 'Editar actuación' : 'Nueva actuación' }}</h2>
    <p class="modal__desc">
      Vistas, plazos, reuniones y diligencias quedan registrados en la agenda del despacho.
    </p>

    <form class="form" novalidate @submit.prevent="guardar">
      <p v-if="errorGeneral" class="form-error" role="alert">
        <AlertCircle :size="17" aria-hidden="true" />
        {{ errorGeneral }}
      </p>

      <div class="form-grid">
        <div class="field field--full">
          <label class="field__label" for="evento-titulo">Título de la actuación</label>
          <input
            id="evento-titulo"
            v-model="formulario.titulo"
            class="input"
            type="text"
            data-autofocus
            :aria-invalid="errores.titulo ? 'true' : undefined"
            :aria-describedby="errores.titulo ? 'evento-titulo-error' : undefined"
          />
          <p v-if="errores.titulo" id="evento-titulo-error" class="field__error">
            {{ errores.titulo }}
          </p>
        </div>

        <div class="field">
          <label class="field__label" for="evento-tipo">Tipo</label>
          <select id="evento-tipo" v-model="formulario.tipo" class="select">
            <option v-for="opcion in TIPOS_EVENTO" :key="opcion" :value="opcion">
              {{ TIPO_EVENTO_META[opcion].label }}
            </option>
          </select>
        </div>

        <div class="field">
          <label class="field__label" for="evento-expediente">Expediente vinculado</label>
          <select id="evento-expediente" v-model="formulario.expedienteId" class="select">
            <option value="">Sin expediente (actuación general)</option>
            <option
              v-for="expediente in expedientesOrdenados"
              :key="expediente.id"
              :value="expediente.id"
            >
              {{ expediente.referencia }} · {{ expediente.titulo }}
            </option>
          </select>
        </div>

        <div class="field">
          <label class="field__label" for="evento-fecha">Fecha</label>
          <input
            id="evento-fecha"
            v-model="formulario.fecha"
            class="input"
            type="date"
            :min="esEdicion ? undefined : hoyParaInput()"
            :aria-invalid="errores.fecha ? 'true' : undefined"
            :aria-describedby="errores.fecha ? 'evento-fecha-error' : undefined"
          />
          <p v-if="errores.fecha" id="evento-fecha-error" class="field__error">
            {{ errores.fecha }}
          </p>
        </div>

        <div class="field">
          <label class="field__label" for="evento-hora">Hora de inicio</label>
          <input
            id="evento-hora"
            v-model="formulario.hora"
            class="input"
            type="time"
            :disabled="formulario.todoElDia"
            :aria-invalid="errores.hora ? 'true' : undefined"
            :aria-describedby="errores.hora ? 'evento-hora-error' : undefined"
          />
          <p v-if="errores.hora" id="evento-hora-error" class="field__error">
            {{ errores.hora }}
          </p>
          <label class="checkbox">
            <input v-model="formulario.todoElDia" type="checkbox" />
            Todo el día
          </label>
        </div>

        <div class="field field--full">
          <label class="field__label" for="evento-lugar">Lugar o sede</label>
          <input
            id="evento-lugar"
            v-model="formulario.lugar"
            class="input"
            type="text"
            :aria-invalid="errores.lugar ? 'true' : undefined"
            :aria-describedby="errores.lugar ? 'evento-lugar-error' : undefined"
          />
          <p v-if="errores.lugar" id="evento-lugar-error" class="field__error">
            {{ errores.lugar }}
          </p>
        </div>

        <div class="field field--full">
          <label class="field__label" for="evento-descripcion">Notas (opcional)</label>
          <textarea
            id="evento-descripcion"
            v-model="formulario.descripcion"
            class="textarea"
            rows="3"
          />
        </div>
      </div>

      <div class="form-actions">
        <button type="button" class="btn btn--secondary" :disabled="guardando" @click="emit('cerrado')">Cancelar</button>
        <button type="submit" class="btn btn--primary" :disabled="guardando">
          {{ guardando ? 'Guardando…' : esEdicion ? 'Guardar cambios' : 'Añadir a la agenda' }}
        </button>
      </div>
    </form>
  </BaseModal>
</template>

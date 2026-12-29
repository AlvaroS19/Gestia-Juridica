<script setup lang="ts">
import { reactive, ref } from 'vue'
import { AlertCircle } from '@lucide/vue'
import BaseModal from '../ui/BaseModal.vue'
import { useDatosStore } from '../../stores/datos'
import type { Cliente, ClienteEstado, ClienteTipo } from '../../types'
import { CLIENTE_TIPOS, CLIENTE_TIPO_LABELS } from '../../utils/labels'

const props = defineProps<{ cliente?: Cliente }>()
const emit = defineEmits<{ cerrado: []; guardado: [mensaje: string] }>()

const datos = useDatosStore()
const esEdicion = Boolean(props.cliente)

const formulario = reactive({
  nombre: props.cliente?.nombre ?? '',
  tipo: (props.cliente?.tipo ?? 'particular') as ClienteTipo,
  nif: props.cliente?.nif ?? '',
  email: props.cliente?.email ?? '',
  telefono: props.cliente?.telefono ?? '',
  ciudad: props.cliente?.ciudad ?? '',
  estado: (props.cliente?.estado ?? 'activo') as ClienteEstado,
})

const errores = reactive<Record<string, string>>({})
const errorGeneral = ref('')
const guardando = ref(false)

function validar(): boolean {
  for (const clave of Object.keys(errores)) delete errores[clave]
  const nombre = formulario.nombre.trim()
  if (nombre.length < 2) errores.nombre = 'Indica el nombre completo o la razón social.'
  if (formulario.nif.trim().length < 5) errores.nif = 'Introduce un NIF o CIF válido.'
  if (!/^\S+@\S+\.\S+$/.test(formulario.email.trim())) {
    errores.email = 'Introduce un correo electrónico válido.'
  }
  if (formulario.telefono.replace(/\D/g, '').length < 6) {
    errores.telefono = 'Introduce un teléfono de contacto.'
  }
  if (formulario.ciudad.trim().length < 2) errores.ciudad = 'Indica la localidad.'
  return Object.keys(errores).length === 0
}

async function guardar(): Promise<void> {
  errorGeneral.value = ''
  if (!validar() || guardando.value) return
  const datosLimpios = {
    nombre: formulario.nombre.trim(),
    tipo: formulario.tipo,
    nif: formulario.nif.trim().toUpperCase(),
    email: formulario.email.trim(),
    telefono: formulario.telefono.trim(),
    ciudad: formulario.ciudad.trim(),
    estado: formulario.estado,
  }
  guardando.value = true
  try {
    if (props.cliente) {
      await datos.editarCliente(props.cliente.id, datosLimpios)
      emit('guardado', `Cliente «${datosLimpios.nombre}» actualizado.`)
    } else {
      const nuevo = await datos.crearCliente(datosLimpios)
      emit('guardado', `Cliente «${nuevo.nombre}» creado.`)
    }
  } catch (error) {
    errorGeneral.value = error instanceof Error ? error.message : 'No se pudo guardar el cliente.'
  } finally {
    guardando.value = false
  }
}
</script>

<template>
  <BaseModal
    :open="true"
    :title="esEdicion ? 'Editar cliente' : 'Nuevo cliente'"
    @close="emit('cerrado')"
  >
    <h2 class="modal__title">{{ esEdicion ? 'Editar cliente' : 'Nuevo cliente' }}</h2>
    <p class="modal__desc">
      {{ datos.esNube ? 'Los datos de contacto y la información fiscal se guardan en tu cuenta de Supabase.' : 'Los datos de contacto y la información fiscal se guardan en este navegador.' }}
    </p>

    <form class="form" novalidate @submit.prevent="guardar">
      <p v-if="errorGeneral" class="form-error" role="alert">
        <AlertCircle :size="17" aria-hidden="true" />
        {{ errorGeneral }}
      </p>

      <div class="form-grid">
        <div class="field field--full">
          <label class="field__label" for="cliente-nombre">Nombre o razón social</label>
          <input
            id="cliente-nombre"
            v-model="formulario.nombre"
            class="input"
            type="text"
            autocomplete="name"
            data-autofocus
            :aria-invalid="errores.nombre ? 'true' : undefined"
            :aria-describedby="errores.nombre ? 'cliente-nombre-error' : undefined"
          />
          <p v-if="errores.nombre" id="cliente-nombre-error" class="field__error">
            {{ errores.nombre }}
          </p>
        </div>

        <div class="field">
          <label class="field__label" for="cliente-tipo">Tipo de cliente</label>
          <select id="cliente-tipo" v-model="formulario.tipo" class="select">
            <option v-for="opcion in CLIENTE_TIPOS" :key="opcion" :value="opcion">
              {{ CLIENTE_TIPO_LABELS[opcion] }}
            </option>
          </select>
        </div>

        <div class="field">
          <label class="field__label" for="cliente-nif">NIF / CIF</label>
          <input
            id="cliente-nif"
            v-model="formulario.nif"
            class="input"
            type="text"
            autocomplete="off"
            :aria-invalid="errores.nif ? 'true' : undefined"
            :aria-describedby="errores.nif ? 'cliente-nif-error' : undefined"
          />
          <p v-if="errores.nif" id="cliente-nif-error" class="field__error">{{ errores.nif }}</p>
        </div>

        <div class="field">
          <label class="field__label" for="cliente-email">Correo electrónico</label>
          <input
            id="cliente-email"
            v-model="formulario.email"
            class="input"
            type="email"
            autocomplete="email"
            :aria-invalid="errores.email ? 'true' : undefined"
            :aria-describedby="errores.email ? 'cliente-email-error' : undefined"
          />
          <p v-if="errores.email" id="cliente-email-error" class="field__error">
            {{ errores.email }}
          </p>
        </div>

        <div class="field">
          <label class="field__label" for="cliente-telefono">Teléfono</label>
          <input
            id="cliente-telefono"
            v-model="formulario.telefono"
            class="input"
            type="tel"
            autocomplete="tel"
            :aria-invalid="errores.telefono ? 'true' : undefined"
            :aria-describedby="errores.telefono ? 'cliente-telefono-error' : undefined"
          />
          <p v-if="errores.telefono" id="cliente-telefono-error" class="field__error">
            {{ errores.telefono }}
          </p>
        </div>

        <div class="field">
          <label class="field__label" for="cliente-ciudad">Localidad</label>
          <input
            id="cliente-ciudad"
            v-model="formulario.ciudad"
            class="input"
            type="text"
            autocomplete="address-level2"
            :aria-invalid="errores.ciudad ? 'true' : undefined"
            :aria-describedby="errores.ciudad ? 'cliente-ciudad-error' : undefined"
          />
          <p v-if="errores.ciudad" id="cliente-ciudad-error" class="field__error">
            {{ errores.ciudad }}
          </p>
        </div>

        <div class="field">
          <label class="field__label" for="cliente-estado">Estado</label>
          <select id="cliente-estado" v-model="formulario.estado" class="select">
            <option value="activo">Activo</option>
            <option value="inactivo">Inactivo</option>
          </select>
        </div>
      </div>

      <div class="form-actions">
        <button type="button" class="btn btn--secondary" :disabled="guardando" @click="emit('cerrado')">Cancelar</button>
        <button type="submit" class="btn btn--primary" :disabled="guardando">
          {{ guardando ? 'Guardando…' : esEdicion ? 'Guardar cambios' : 'Crear cliente' }}
        </button>
      </div>
    </form>
  </BaseModal>
</template>

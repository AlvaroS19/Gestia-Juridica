<script setup lang="ts">
import { Search, X } from '@lucide/vue'

const model = defineModel<string>({ required: true })

withDefaults(defineProps<{ placeholder?: string; ariaLabel?: string }>(), {
  placeholder: 'Buscar…',
  ariaLabel: undefined,
})
</script>

<template>
  <div class="search-field">
    <Search class="search-field__icon" :size="17" aria-hidden="true" />
    <input
      v-model="model"
      type="search"
      class="input search-field__input"
      :placeholder="placeholder"
      :aria-label="ariaLabel ?? placeholder"
      autocomplete="off"
    />
    <button
      v-if="model.length > 0"
      type="button"
      class="search-field__clear"
      aria-label="Limpiar búsqueda"
      @click="model = ''"
    >
      <X :size="15" aria-hidden="true" />
    </button>
  </div>
</template>

<script setup lang="ts">
import type { Component } from 'vue'
import { SearchX } from '@lucide/vue'

withDefaults(defineProps<{ titulo: string; descripcion: string; icono?: Component }>(), {
  icono: () => SearchX,
})
</script>

<template>
  <div class="empty-state">
    <span class="empty-state__icon">
      <component :is="icono" :size="24" :stroke-width="1.8" aria-hidden="true" />
    </span>
    <h2 class="empty-state__title">{{ titulo }}</h2>
    <p class="empty-state__desc">{{ descripcion }}</p>
    <div v-if="$slots.default" class="empty-state__actions">
      <slot />
    </div>
  </div>
</template>

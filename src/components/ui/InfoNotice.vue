<script setup lang="ts">
import { Info } from '@lucide/vue'

withDefaults(defineProps<{ tono?: 'info' | 'neutral' }>(), { tono: 'info' })
</script>

<template>
  <div class="notice" :class="`notice--${tono}`" role="note">
    <Info class="notice__icon" :size="18" aria-hidden="true" />
    <div class="notice__content">
      <slot />
    </div>
  </div>
</template>

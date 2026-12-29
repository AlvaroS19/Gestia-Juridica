<script setup lang="ts">
import type { BadgeTono } from '../../types'

withDefaults(defineProps<{ tono?: BadgeTono; punto?: boolean }>(), {
  tono: 'neutral',
  punto: false,
})
</script>

<template>
  <span class="badge" :class="[`badge--${tono}`, { 'badge--punto': punto }]">
    <slot />
  </span>
</template>

<script setup lang="ts">
import FormularioGlobal from './components/forms/FormularioGlobal.vue'
import AppToast from './components/ui/AppToast.vue'
</script>

<template>
  <RouterView />
  <FormularioGlobal />
  <AppToast />
</template>

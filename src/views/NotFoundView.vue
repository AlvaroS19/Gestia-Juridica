<script setup lang="ts">
import { ArrowLeft, Scale } from '@lucide/vue'
</script>

<template>
  <main class="not-found">
    <div class="not-found__content">
      <div class="not-found__logo">
        <span class="not-found__logo-mark">
          <Scale :size="22" :stroke-width="2" aria-hidden="true" />
        </span>
        <span class="not-found__logo-text">Gestia<span>Jurídica</span></span>
      </div>

      <p class="not-found__code">Error 404</p>
      <h1 class="not-found__title">No encontramos esa página</h1>
      <p class="not-found__desc">
        La dirección que has introducido no existe o ha cambiado. Vuelve al inicio para seguir
        trabajando con el despacho.
      </p>

      <RouterLink to="/dashboard" class="btn btn--primary">
        <ArrowLeft :size="17" aria-hidden="true" />
        Volver al inicio
      </RouterLink>
    </div>
  </main>
</template>

<style scoped>
.not-found {
  display: grid;
  place-items: center;
  min-height: 100vh;
  padding: 32px 20px;
  background: var(--color-bg);
}

.not-found__content {
  display: flex;
  flex-direction: column;
  align-items: center;
  max-width: 460px;
  text-align: center;
}

.not-found__logo {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 34px;
}

.not-found__logo-mark {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 6px;
  background: var(--color-navy-900);
  color: #ffffff;
}

.not-found__logo-text {
  font-size: 20px;
  font-weight: 700;
  letter-spacing: -0.025em;
  color: var(--color-navy-950);
}

.not-found__logo-text {
  display: flex;
  flex-direction: column;
  line-height: 1.05;
}

.not-found__logo-text span {
  margin-top: 2px;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--color-blue-700);
}

.not-found__code {
  font-size: 12px;
  font-weight: 650;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--color-blue-700);
}

.not-found__title {
  margin-top: 10px;
  font-size: clamp(1.6rem, 3vw, 2rem);
  font-weight: 700;
  line-height: 1.15;
  letter-spacing: -0.03em;
  color: var(--color-navy-950);
}

.not-found__desc {
  margin: 12px 0 24px;
  font-size: 14.5px;
  line-height: 1.6;
  color: var(--color-text-secondary);
}
</style>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import {
  AlertCircle,
  ArrowRight,
  Briefcase,
  CalendarClock,
  FolderOpen,
  Lock,
  Mail,
  Scale,
} from '@lucide/vue'
import InfoNotice from '../components/ui/InfoNotice.vue'
import { useSessionStore } from '../stores/session'

const router = useRouter()
const route = useRoute()
const session = useSessionStore()
const { usuario, despacho } = storeToRefs(session)

const email = ref(session.esNube ? '' : (usuario.value?.email ?? ''))
const password = ref(session.esNube ? '' : 'demo-gestia')
const error = ref('')
const enviando = ref(false)

const sesionCerrada = computed(() => route.query.sesion === 'cerrada')

async function entrar(): Promise<void> {
  if (enviando.value) return
  error.value = ''
  if (!session.esNube) {
    await router.push('/dashboard')
    return
  }
  enviando.value = true
  const resultado = await session.iniciarSesion(email.value, password.value)
  enviando.value = false
  if (!resultado.ok) {
    error.value = resultado.error ?? 'No se pudo iniciar sesión. Inténtalo de nuevo.'
    return
  }
  const destino = route.query.redirect
  const redirect =
    typeof destino === 'string' && destino.startsWith('/') && !destino.startsWith('//')
      ? destino
      : '/dashboard'
  await router.push(redirect)
}
</script>

<template>
  <div class="login">
    <section class="login__brand" aria-label="Presentación de Gestia Jurídica">
      <div>
        <div class="login__logo">
          <span class="login__logo-mark">
            <Scale :size="24" :stroke-width="2" aria-hidden="true" />
          </span>
          <span class="login__logo-text">Gestia<span>Jurídica</span></span>
        </div>

        <p class="login__tagline">El CRM jurídico que ordena tu despacho.</p>
        <p class="login__lead">
          Clientes, expedientes, documentos y agenda en un único panel pensado para despachos de
          abogados.
        </p>

        <ul class="login__features">
          <li>
            <span class="login__feature-icon">
              <Briefcase :size="18" aria-hidden="true" />
            </span>
            <div>
              <strong>Expedientes bajo control</strong>
              <p>Sigue el estado y las próximas actuaciones de cada asunto.</p>
            </div>
          </li>
          <li>
            <span class="login__feature-icon">
              <FolderOpen :size="18" aria-hidden="true" />
            </span>
            <div>
              <strong>Documentos centralizados</strong>
              <p>Encuentra contratos, escritos y pruebas en segundos.</p>
            </div>
          </li>
          <li>
            <span class="login__feature-icon">
              <CalendarClock :size="18" aria-hidden="true" />
            </span>
            <div>
              <strong>Agenda sin plazos perdidos</strong>
              <p>Vistas, plazos y reuniones siempre a la vista.</p>
            </div>
          </li>
        </ul>
      </div>

      <p class="login__brand-foot">{{ despacho.nombre }} · {{ session.esNube ? 'Acceso con Supabase' : 'Datos ficticios' }}</p>
    </section>

    <section class="login__panel" aria-label="Acceso al panel">
      <div class="login__card">
        <div class="login__mobile-logo">
          <span class="login__logo-mark">
            <Scale :size="20" :stroke-width="2" aria-hidden="true" />
          </span>
          <span class="login__mobile-logo-text">Gestia<span>Jurídica</span></span>
        </div>

        <div>
          <span class="login__eyebrow">Gestia Jurídica</span>
          <h1 class="login__title">Accede a tu panel</h1>
          <p class="login__subtitle">Entra en el panel de {{ despacho.nombre }}.</p>
        </div>

        <InfoNotice v-if="sesionCerrada" tono="neutral">
          {{
            session.esNube
              ? 'Has cerrado la sesión. Puedes volver a entrar cuando quieras.'
              : 'Has cerrado la sesión de demostración. Puedes volver a entrar cuando quieras.'
          }}
        </InfoNotice>

        <div v-if="session.errorConfiguracion" class="form-error" role="alert">
          <AlertCircle :size="17" aria-hidden="true" />
          {{ session.errorConfiguracion }}
        </div>
        <div v-if="error" class="form-error" role="alert">
          <AlertCircle :size="17" aria-hidden="true" />
          {{ error }}
        </div>

        <form class="login__form" @submit.prevent="entrar">
          <div class="field">
            <label class="field__label" for="login-email">Correo electrónico</label>
            <div class="login__input-icon">
              <Mail :size="17" aria-hidden="true" />
              <input
                id="login-email"
                v-model="email"
                class="input"
                type="email"
                autocomplete="username"
                :disabled="enviando"
                required
              />
            </div>
          </div>

          <div class="field">
            <label class="field__label" for="login-password">Contraseña</label>
            <div class="login__input-icon">
              <Lock :size="17" aria-hidden="true" />
              <input
                id="login-password"
                v-model="password"
                class="input"
                type="password"
                autocomplete="current-password"
                :disabled="enviando"
                required
              />
            </div>
          </div>

          <button type="submit" class="btn btn--primary login__submit" :disabled="enviando">
            {{ enviando ? 'Entrando…' : 'Entrar al panel' }}
            <ArrowRight :size="17" aria-hidden="true" />
          </button>
        </form>

        <InfoNotice tono="neutral">
          <template v-if="session.esNube">
            Acceso mediante Supabase Auth. Los usuarios se crean desde el panel de Supabase y
            cada cuenta solo puede ver sus propios datos.
          </template>
          <template v-else>
            Acceso de demostración: no existe autenticación real ni datos protegidos.
          </template>
        </InfoNotice>
      </div>
    </section>
  </div>
</template>

<style scoped>
.login {
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
  min-height: 100vh;
  background: var(--color-surface);
}

.login__brand {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 40px;
  padding: 48px 56px;
  background: var(--color-navy-900);
  color: #ffffff;
}

.login__logo {
  display: inline-flex;
  align-items: center;
  gap: 11px;
}

.login__logo-mark {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(255, 255, 255, 0.08);
  color: #ffffff;
}

.login__logo-text {
  display: flex;
  flex-direction: column;
  font-size: 21px;
  font-weight: 700;
  line-height: 1.05;
  letter-spacing: -0.02em;
  color: #ffffff;
}

.login__logo-text span,
.login__mobile-logo-text span {
  margin-top: 3px;
  font-size: 12.5px;
  font-weight: 500;
  letter-spacing: 0.03em;
  color: #a8c8ea;
}

.login__tagline {
  max-width: 460px;
  margin-top: 56px;
  font-size: clamp(1.9rem, 3.2vw, 2.6rem);
  font-weight: 700;
  line-height: 1.14;
  letter-spacing: -0.03em;
  color: #ffffff;
}

.login__lead {
  max-width: 440px;
  margin-top: 16px;
  font-size: 15.5px;
  line-height: 1.6;
  color: #b9cde3;
}

.login__features {
  display: flex;
  flex-direction: column;
  gap: 20px;
  max-width: 440px;
  margin-top: 40px;
}

.login__features li {
  display: flex;
  align-items: flex-start;
  gap: 14px;
}

.login__feature-icon {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 40px;
  height: 40px;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.07);
  color: #93c5fd;
}

.login__features strong {
  display: block;
  font-size: 14.5px;
  font-weight: 600;
  color: #ffffff;
}

.login__features p {
  margin-top: 2px;
  font-size: 14px;
  line-height: 1.5;
  color: #a9c0d8;
}

.login__brand-foot {
  font-size: 12.5px;
  color: #7f9ab8;
}

.login__panel {
  display: grid;
  place-items: center;
  padding: 40px 32px;
  background: var(--color-surface);
}

.login__card {
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: min(100%, 400px);
}

.login__mobile-logo {
  display: none;
  align-items: center;
  gap: 10px;
}

.login__mobile-logo .login__logo-mark {
  width: 36px;
  height: 36px;
  border-color: transparent;
  background: var(--color-navy-900);
}

.login__mobile-logo-text {
  display: flex;
  flex-direction: column;
  font-size: 20px;
  font-weight: 700;
  line-height: 1.05;
  letter-spacing: -0.02em;
  color: var(--color-navy-950);
}

.login__mobile-logo-text span {
  color: var(--color-text-secondary);
}

.login__eyebrow {
  font-size: 12.5px;
  font-weight: 650;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--color-blue-700);
}

.login__title {
  margin-top: 8px;
  font-size: clamp(1.6rem, 2.6vw, 1.9rem);
  font-weight: 700;
  line-height: 1.15;
  letter-spacing: -0.03em;
  color: var(--color-navy-950);
}

.login__subtitle {
  margin-top: 8px;
  font-size: 14.5px;
  color: var(--color-text-secondary);
}

.login__form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.login__input-icon {
  position: relative;
  display: flex;
  align-items: center;
}

.login__input-icon svg {
  position: absolute;
  left: 13px;
  color: var(--color-text-muted);
  pointer-events: none;
}

.login__input-icon .input {
  padding-left: 40px;
  height: 44px;
}

.login__submit {
  width: 100%;
  height: 44px;
  margin-top: 4px;
}

@media (max-width: 960px) {
  .login {
    grid-template-columns: minmax(0, 1fr);
  }

  .login__brand {
    display: none;
  }

  .login__panel {
    padding: 28px 20px;
  }

  .login__mobile-logo {
    display: inline-flex;
  }
}
</style>

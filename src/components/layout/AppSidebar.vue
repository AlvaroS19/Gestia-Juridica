<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'
import {
  Briefcase,
  CalendarDays,
  FolderOpen,
  Home,
  LogOut,
  Scale,
  Settings,
  Users,
  X,
} from '@lucide/vue'
import { useSessionStore } from '../../stores/session'
import { useUiStore } from '../../stores/ui'

const router = useRouter()
const ui = useUiStore()
const session = useSessionStore()
const { usuario, despacho } = storeToRefs(session)
const { sidebarOpen } = storeToRefs(ui)

const enlaces = [
  { nombre: 'Inicio', ruta: '/dashboard', icono: Home },
  { nombre: 'Clientes', ruta: '/clientes', icono: Users },
  { nombre: 'Expedientes', ruta: '/expedientes', icono: Briefcase },
  { nombre: 'Documentos', ruta: '/documentos', icono: FolderOpen },
  { nombre: 'Agenda', ruta: '/agenda', icono: CalendarDays },
  { nombre: 'Configuración', ruta: '/configuracion', icono: Settings },
] as const

async function cerrarSesion(): Promise<void> {
  ui.closeSidebar()
  await session.cerrarSesion()
  router.push({ path: '/login', query: { sesion: 'cerrada' } })
}
</script>

<template>
  <aside id="navegacion-principal" class="sidebar" :class="{ 'sidebar--abierto': sidebarOpen }" aria-label="Navegación principal">
    <div class="sidebar__brand">
      <RouterLink
        to="/dashboard"
        class="sidebar__logo"
        aria-label="Gestia Jurídica, ir a Inicio"
        @click="ui.closeSidebar()"
      >
        <span class="sidebar__logo-mark">
          <Scale :size="20" :stroke-width="2" aria-hidden="true" />
        </span>
        <span class="sidebar__logo-text">Gestia<span>Jurídica</span></span>
      </RouterLink>
      <button
        type="button"
        class="sidebar__close"
        aria-label="Cerrar menú de navegación"
        @click="ui.closeSidebar()"
      >
        <X :size="20" aria-hidden="true" />
      </button>
    </div>

    <nav class="sidebar__nav" aria-label="Secciones">
      <ul class="sidebar__list">
        <li v-for="enlace in enlaces" :key="enlace.ruta">
          <RouterLink
            :to="enlace.ruta"
            class="sidebar__link"
            active-class="sidebar__link--activo"
            @click="ui.closeSidebar()"
          >
            <component :is="enlace.icono" :size="19" :stroke-width="1.9" aria-hidden="true" />
            <span>{{ enlace.nombre }}</span>
          </RouterLink>
        </li>
      </ul>
    </nav>

    <div class="sidebar__footer">
      <div class="sidebar__firm">
        <span class="sidebar__firm-icon">
          <Scale :size="16" aria-hidden="true" />
        </span>
        <div class="sidebar__firm-text">
          <p class="sidebar__firm-name">{{ despacho.nombre }}</p>
          <p class="sidebar__firm-sub">{{ session.esNube ? 'Despacho' : 'Despacho de ejemplo' }}</p>
        </div>
      </div>

      <div class="sidebar__user">
        <span class="avatar avatar--dark" aria-hidden="true">{{ usuario?.iniciales }}</span>
        <div class="sidebar__user-info">
          <p class="sidebar__user-name">{{ usuario?.nombre }}</p>
          <p class="sidebar__user-role">{{ usuario?.rol }}</p>
        </div>
        <button
          type="button"
          class="sidebar__logout"
          aria-label="Cerrar sesión"
          @click="cerrarSesion"
        >
          <LogOut :size="16" aria-hidden="true" />
          <span>Salir</span>
        </button>
      </div>
    </div>
  </aside>
</template>

<style scoped>
.sidebar {
  position: fixed;
  inset: 0 auto 0 0;
  z-index: 80;
  display: flex;
  flex-direction: column;
  width: var(--sidebar-width);
  padding: 20px 12px 16px;
  overflow-y: auto;
  background: var(--color-navy-900);
  color: #c9d8ea;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.16) transparent;
}

.sidebar__brand {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 2px 8px 20px;
}

.sidebar__logo {
  display: inline-flex;
  align-items: center;
  gap: 11px;
  border-radius: 6px;
}

.sidebar__logo-mark {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(255, 255, 255, 0.08);
  color: #ffffff;
}

.sidebar__logo-text {
  display: flex;
  flex-direction: column;
  font-size: 19px;
  font-weight: 700;
  line-height: 1.05;
  letter-spacing: -0.02em;
  color: #ffffff;
}

.sidebar__logo-text span {
  margin-top: 3px;
  font-size: 12.5px;
  font-weight: 500;
  letter-spacing: 0.03em;
  color: #a8c8ea;
}

.sidebar__close {
  display: none;
  place-items: center;
  width: 40px;
  height: 40px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: #b6c8dd;
}

.sidebar__close:hover {
  background: rgba(255, 255, 255, 0.08);
  color: #ffffff;
}

.sidebar__nav {
  flex: 1;
}

.sidebar__list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.sidebar__link {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 44px;
  padding: 10px 12px;
  border-radius: 6px;
  font-size: 15px;
  font-weight: 500;
  color: #c2d2e5;
  transition:
    background-color var(--transition),
    color var(--transition);
}

.sidebar__link:hover {
  background: rgba(255, 255, 255, 0.06);
  color: #ffffff;
}

.sidebar__link--activo {
  background: rgba(255, 255, 255, 0.09);
  box-shadow: inset 3px 0 0 #93c5fd;
  color: #ffffff;
  font-weight: 600;
}

.sidebar__link--activo svg {
  color: #93c5fd;
}

.sidebar__footer {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: auto;
  padding-top: 16px;
  border-top: 1px solid rgba(255, 255, 255, 0.09);
}

.sidebar__firm {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 6px;
}

.sidebar__firm-icon {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 30px;
  height: 30px;
  border-radius: 6px;
  background: rgba(147, 197, 253, 0.12);
  color: #93c5fd;
}

.sidebar__firm-text {
  min-width: 0;
}

.sidebar__firm-name {
  font-size: 13.5px;
  font-weight: 600;
  color: #eef4fb;
}

.sidebar__firm-sub {
  font-size: 12.5px;
  color: #9eb4cc;
}

.sidebar__user {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 10px;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(255, 255, 255, 0.04);
}

.sidebar__user-info {
  flex: 1;
  min-width: 0;
}

.sidebar__user-name {
  overflow: hidden;
  font-size: 13.5px;
  font-weight: 600;
  color: #f1f5fb;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.sidebar__user-role {
  font-size: 12.5px;
  color: #9eb4cc;
}

.sidebar__logout {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex-shrink: 0;
  height: 36px;
  padding: 0 8px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: #c2d2e5;
  font-size: 12.5px;
  font-weight: 600;
  transition:
    background-color var(--transition),
    color var(--transition);
}

.sidebar__logout:hover {
  background: rgba(255, 255, 255, 0.1);
  color: #ffffff;
}

@media (max-width: 1023px) {
  .sidebar {
    transform: translateX(-102%);
    transition: transform 220ms ease;
  }

  .sidebar--abierto {
    transform: translateX(0);
    box-shadow: 0 16px 40px rgba(4, 15, 32, 0.4);
  }

  .sidebar__close {
    display: grid;
    width: 44px;
    height: 44px;
  }

  .sidebar__logout {
    height: 44px;
  }
}
</style>

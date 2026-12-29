import { createRouter, createWebHistory } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'
import AppLayout from '../components/layout/AppLayout.vue'
import { useSessionStore } from '../stores/session'

declare module 'vue-router' {
  interface RouteMeta {
    title?: string
  }
}

const routes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'login',
    component: () => import('../views/LoginView.vue'),
    meta: { title: 'Iniciar sesión' },
  },
  {
    path: '/',
    component: AppLayout,
    children: [
      { path: '', redirect: { name: 'dashboard' } },
      {
        path: 'dashboard',
        name: 'dashboard',
        component: () => import('../views/DashboardView.vue'),
        meta: { title: 'Inicio' },
      },
      {
        path: 'clientes',
        name: 'clientes',
        component: () => import('../views/ClientesView.vue'),
        meta: { title: 'Clientes' },
      },
      {
        path: 'clientes/:id',
        name: 'cliente-detalle',
        component: () => import('../views/ClienteDetalleView.vue'),
        meta: { title: 'Ficha de cliente' },
      },
      {
        path: 'expedientes',
        name: 'expedientes',
        component: () => import('../views/ExpedientesView.vue'),
        meta: { title: 'Expedientes' },
      },
      {
        path: 'expedientes/:id',
        name: 'expediente-detalle',
        component: () => import('../views/ExpedienteDetalleView.vue'),
        meta: { title: 'Ficha de expediente' },
      },
      {
        path: 'documentos',
        name: 'documentos',
        component: () => import('../views/DocumentosView.vue'),
        meta: { title: 'Documentos' },
      },
      {
        path: 'agenda',
        name: 'agenda',
        component: () => import('../views/AgendaView.vue'),
        meta: { title: 'Agenda' },
      },
      {
        path: 'configuracion',
        name: 'configuracion',
        component: () => import('../views/ConfiguracionView.vue'),
        meta: { title: 'Configuración' },
      },
    ],
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('../views/NotFoundView.vue'),
    meta: { title: 'Página no encontrada' },
  },
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior: () => ({ top: 0 }),
})

router.beforeEach(async (to) => {
  const session = useSessionStore()
  await session.inicializar()
  if (!session.esNube) return true
  if (to.name === 'login') {
    return session.autenticado ? { name: 'dashboard' } : true
  }
  if (!session.autenticado) {
    const redirect =
      to.fullPath && to.fullPath !== '/' && !to.fullPath.startsWith('/login')
        ? to.fullPath
        : undefined
    return { name: 'login', query: redirect ? { redirect } : undefined }
  }
  return true
})

router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} · Gestia Jurídica` : 'Gestia Jurídica'
})

export default router

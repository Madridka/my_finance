import { createRouter, createWebHashHistory } from 'vue-router'
import DashboardPage from '../pages/DashboardPage.vue'

export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'dashboard', component: DashboardPage, meta: { section: 'dashboard' } },
    {
      path: '/entity/:kind/:id', name: 'entity', props: true,
      component: () => import('../pages/EntityPage.vue'), meta: { section: 'dashboard' },
    },
    { path: '/history', name: 'history', component: () => import('../pages/HistoryPage.vue'), meta: { section: 'history' } },
    { path: '/settings', name: 'settings', component: () => import('../pages/SettingsPage.vue'), meta: { section: 'settings' } },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior: (to, from, position) => position ?? (to.path === from.path ? undefined : { top: 0 }),
})

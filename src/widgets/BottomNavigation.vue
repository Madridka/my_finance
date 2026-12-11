<script setup lang="ts">
import { History, LayoutGrid, Settings2 } from 'lucide-vue-next'
import { RouterLink, useRoute } from 'vue-router'

const route = useRoute()
const links = [
  { route: 'dashboard', label: 'Панель', icon: LayoutGrid },
  { route: 'history', label: 'История', icon: History },
  { route: 'settings', label: 'Настройки', icon: Settings2 },
] as const
</script>

<template>
  <nav class="navigation" aria-label="Основная навигация">
    <RouterLink v-for="item in links" :key="item.route" :to="{ name: item.route }" class="nav-link"
      :class="{ 'nav-active': route.meta.section === item.route }" :aria-current="route.meta.section === item.route ? 'page' : undefined">
      <span class="nav-glyph"><component :is="item.icon" :size="19" :stroke-width="2" aria-hidden="true" /></span>
      <span>{{ item.label }}</span>
    </RouterLink>
  </nav>
</template>

<script setup lang="ts">
import { Inbox } from 'lucide-vue-next'

defineProps<{ title: string; description?: string }>()
</script>

<template>
  <div class="surface empty-state">
    <span class="empty-state-icon"><slot name="icon"><Inbox :size="23" aria-hidden="true" /></slot></span>
    <h2>{{ title }}</h2>
    <p v-if="description" class="muted">{{ description }}</p>
    <slot />
  </div>
</template>

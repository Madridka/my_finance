<script setup lang="ts">
import { Plus } from 'lucide-vue-next'
import FinanceIcon from '../shared/ui/FinanceIcon.vue'

defineProps<{
  name: string
  icon?: string
  color?: string
  amount?: string
  caption?: string
  description?: string
  add?: boolean
  suggested?: boolean
  dragKey?: string
  dropState?: 'allowed' | 'blocked' | 'over' | 'source'
}>()

defineEmits<{ click: [] }>()
</script>

<template>
  <button type="button" class="finance-tile" :class="[dropState && `drop-${dropState}`, { 'tile-add': add, 'tile-suggested': suggested }]"
    :title="description || name" :aria-label="description" :data-finance-grab="dragKey" :data-finance-drop="dragKey"
    @click="$emit('click')">
    <span class="tile-name">{{ name }}</span>
    <span class="tile-icon" data-tile-icon>
      <span v-if="add" class="tile-plus"><Plus :size="21" :stroke-width="1.8" aria-hidden="true" /></span>
      <FinanceIcon v-else :icon="icon || 'wallet'" :color="color || '#2874dc'" :size="48" />
    </span>
    <span v-if="amount !== undefined" class="tile-amount">{{ amount }}</span>
    <span v-if="caption" class="tile-caption">{{ caption }}</span>
  </button>
</template>

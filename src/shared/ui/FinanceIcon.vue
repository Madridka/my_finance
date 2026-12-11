<script setup lang="ts">
import { computed } from 'vue'
import { resolveIcon } from './icons'

const props = withDefaults(defineProps<{
  icon: string
  color: string
  size?: number
}>(), { size: 48 })

const component = computed(() => resolveIcon(props.icon))
const glyphSize = computed(() => Math.round(props.size * 0.46))
</script>

<template>
  <span class="finance-icon" :style="{ backgroundColor: color, width: `${size}px`, height: `${size}px` }" aria-hidden="true">
    <component :is="component" :size="glyphSize" :stroke-width="1.85" />
  </span>
</template>

<style scoped>
.finance-icon {
  display: inline-grid;
  place-items: center;
  flex: none;
  color: white;
  border-radius: 50%;
}
</style>

<script setup lang="ts">
import { ChevronDown, GripVertical, Plus } from 'lucide-vue-next'
import { computed } from 'vue'
import { resolveIcon } from '../shared/ui/icons'

const props = defineProps<{
  id: string; title: string; subtitle: string; total: string; icon: string; color: string;
  collapsed: boolean; editing?: boolean; dropState?: 'allowed' | 'blocked' | 'over' | 'source';
}>()
const glyph = computed(() => resolveIcon(props.icon))
defineEmits<{ toggle: []; add: []; grip: [] }>()
</script>

<template>
  <section class="surface finance-section" :class="dropState && `drop-${dropState}`" :aria-labelledby="`${id}-title`"
    :data-finance-drop="editing ? `section:${id}` : undefined">
    <header class="finance-section-head">
      <button v-if="editing" class="section-grip" type="button" :data-finance-grab="`section:${id}`" :aria-label="`Переместить раздел «${title}»`" @click="$emit('grip')">
        <GripVertical :size="20" aria-hidden="true" />
      </button>
      <button type="button" class="section-toggle" :aria-expanded="!collapsed" :aria-controls="`${id}-content`" @click="$emit('toggle')">
        <span class="section-glyph" :style="{ '--section-color': color }"><component :is="glyph" :size="19" :stroke-width="2" aria-hidden="true" /></span>
        <span class="section-label"><span :id="`${id}-title`" class="section-title" role="heading" aria-level="2">{{ title }}</span><span class="section-subtitle">{{ subtitle }}</span></span>
        <strong class="section-total">{{ total }}</strong>
        <ChevronDown :size="15" class="section-chevron" :class="{ 'section-chevron-collapsed': collapsed }" aria-hidden="true" />
      </button>
      <button type="button" class="icon-button section-add" :aria-label="`Добавить в раздел «${title}»`" @click="$emit('add')"><Plus :size="19" aria-hidden="true" /></button>
    </header>
    <div v-show="!collapsed" :id="`${id}-content`" class="finance-section-content"><slot /></div>
  </section>
</template>

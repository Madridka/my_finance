<script setup lang="ts">
import { addMonths, format, isValid, parseISO } from 'date-fns'
import { ru } from 'date-fns/locale'
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-vue-next'
import { computed, ref } from 'vue'

const month = defineModel<string>({ required: true })
const picker = ref<HTMLDetailsElement>()
const date = computed(() => parseISO(`${month.value}-01`))
const label = computed(() => format(date.value, 'LLLL yyyy', { locale: ru }))

function step(offset: number) {
  const next = addMonths(date.value, offset)
  if (next.getFullYear() >= 1 && next.getFullYear() <= 9999) month.value = format(next, 'yyyy-MM')
}

function choose(event: Event) {
  const input = event.target as HTMLInputElement
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(input.value) || !isValid(parseISO(`${input.value}-01`)) || input.value.startsWith('0000-')) {
    input.value = month.value
    return
  }
  month.value = input.value
  if (picker.value) picker.value.open = false
}

function current() {
  month.value = format(new Date(), 'yyyy-MM')
  if (picker.value) picker.value.open = false
}
</script>

<template>
  <div class="month-picker" aria-label="Выбор месяца">
    <button class="month-step" type="button" aria-label="Предыдущий месяц" @click="step(-1)"><ChevronLeft :size="17" /></button>
    <details ref="picker" class="month-disclosure" @keydown.esc="picker && (picker.open = false)">
      <summary class="month-label"><CalendarDays :size="17" /><span>{{ label }}</span><ChevronDown :size="13" class="muted" /></summary>
      <div class="month-popover surface">
        <label class="field"><span>Месяц операций</span><input type="month" :value="month" min="0001-01" max="9999-12" @change="choose" /></label>
        <button class="button secondary small" type="button" @click="current">Текущий месяц</button>
      </div>
    </details>
    <button class="month-step" type="button" aria-label="Следующий месяц" @click="step(1)"><ChevronRight :size="17" /></button>
  </div>
</template>

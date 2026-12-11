<script setup lang="ts">
import { Check } from 'lucide-vue-next'

const model = defineModel<string>({ required: true })
const palette = [
  { hex: '#1688F5', label: 'Синий' }, { hex: '#36A5EC', label: 'Голубой' },
  { hex: '#43B649', label: 'Зелёный' }, { hex: '#219B8A', label: 'Бирюзовый' },
  { hex: '#F8B92B', label: 'Жёлтый' }, { hex: '#F49820', label: 'Оранжевый' },
  { hex: '#EF5350', label: 'Красный' }, { hex: '#E65391', label: 'Розовый' },
  { hex: '#A343BE', label: 'Пурпурный' }, { hex: '#6953C8', label: 'Фиолетовый' },
  { hex: '#596479', label: 'Серо-синий' }, { hex: '#945849', label: 'Коричневый' },
]
</script>

<template>
  <fieldset class="color-picker">
    <legend>Цвет</legend>
    <div class="color-picker__swatches">
      <button v-for="item in palette" :key="item.hex" type="button" :style="{ background: item.hex }"
        :aria-label="item.label" :title="item.label" :aria-pressed="model.toUpperCase() === item.hex"
        @click="model = item.hex">
        <Check v-if="model.toUpperCase() === item.hex" :size="16" aria-hidden="true" />
      </button>
    </div>
    <label class="field color-picker__input">
      <span>Свой цвет (HEX)</span>
      <input v-model.trim="model" type="text" spellcheck="false" maxlength="7" placeholder="#1688F5" pattern="#[0-9A-Fa-f]{6}" required>
    </label>
  </fieldset>
</template>

<style scoped>
.color-picker { display: grid; gap: .6rem; margin: 0; padding: 0; border: 0; min-width: 0; }
.color-picker legend { font-size: .83rem; font-weight: 650; margin-bottom: .35rem; padding: 0; }
.color-picker__swatches { display: flex; flex-wrap: wrap; gap: .4rem; }
.color-picker__swatches button {
  width: 30px;
  height: 30px;
  display: grid;
  place-items: center;
  border: 2px solid #fff;
  border-radius: 50%;
  color: #fff;
  cursor: pointer;
}
.color-picker__swatches button[aria-pressed="true"] { outline: 1px solid var(--muted, #686879); }
.color-picker__input { max-width: 11rem; }
</style>

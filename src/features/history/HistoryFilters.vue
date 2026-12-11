<script setup lang="ts">
import { SlidersHorizontal, X } from 'lucide-vue-next'
import type { HistoryFilter, HistoryOption } from './history'

defineProps<{
  categories: HistoryOption[]
  wallets: HistoryOption[]
  liabilities: HistoryOption[]
}>()

const filters = defineModel<HistoryFilter>({ required: true })

function clear() {
  filters.value = { from: '', to: '', category: '', wallet: '', liability: '' }
}
</script>

<template>
  <section class="history-filters" aria-label="Дополнительные фильтры">
    <div class="filter-heading">
      <h2><SlidersHorizontal :size="17" /> Фильтры</h2>
      <button class="filter-reset" type="button" @click="clear"><X :size="15" /> Сбросить</button>
    </div>
    <div class="filter-grid">
      <label>
        Начало периода
        <input v-model="filters.from" type="date" :max="filters.to || undefined" />
      </label>
      <label>
        Конец периода
        <input v-model="filters.to" type="date" :min="filters.from || undefined" />
      </label>
      <label>
        Категория
        <select v-model="filters.category">
          <option value="">Все категории</option>
          <option v-for="item in categories" :key="item.id" :value="item.id">{{ item.name }}</option>
        </select>
      </label>
      <label>
        Кошелёк
        <select v-model="filters.wallet">
          <option value="">Все кошельки</option>
          <option v-for="item in wallets" :key="item.id" :value="item.id">{{ item.name }}</option>
        </select>
      </label>
      <label>
        Обязательство
        <select v-model="filters.liability">
          <option value="">Все обязательства</option>
          <option v-for="item in liabilities" :key="item.id" :value="item.id">{{ item.name }}</option>
        </select>
      </label>
    </div>
  </section>
</template>

<style scoped>
.history-filters { padding: 18px; border: 1px solid var(--line); border-radius: 16px; background: var(--surface); }
.filter-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 14px; }
.filter-heading h2 { display: flex; align-items: center; gap: 8px; margin: 0; font-size: 15px; font-weight: 740; }
.filter-reset { display: flex; align-items: center; gap: 5px; background: none; border: 0; padding: 5px; color: var(--accent, #3568e8); cursor: pointer; font-size: 13px; }
.filter-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(150px, 100%), 1fr)); gap: 12px; }
.filter-grid label { display: grid; gap: 6px; min-width: 0; font-size: 13px; font-weight: 600; }
.filter-grid input, .filter-grid select { min-width: 0; width: 100%; padding: 8px 10px; height: 40px; border: 1px solid var(--line); border-radius: 9px; background: var(--surface); color: inherit; font: inherit; font-weight: 400; }
</style>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { History, Search, SlidersHorizontal } from 'lucide-vue-next'
import { useFinanceStore } from '../entities/financeStore'
import type { TransactionKind } from '../shared/types/finance'
import HistoryFilters from '../features/history/HistoryFilters.vue'
import TransactionList from '../features/history/TransactionList.vue'
import { filterTransactions, searchableEntities, transactionLabels, type HistoryFilter } from '../features/history/history'
import EmptyState from '../widgets/EmptyState.vue'

const store = useFinanceStore()
const route = useRoute()
const search = ref('')
const type = ref<TransactionKind | ''>('')
const filtersOpen = ref(false)
const filters = ref<HistoryFilter>({ from: '', to: '', category: '', wallet: '', liability: '' })

const transactionTypes = Object.keys(transactionLabels) as TransactionKind[]

const categories = computed(() => searchableEntities(
  [...store.incomeCategories, ...store.expenseCategories], store.transactions, ['income', 'expense'],
))
const wallets = computed(() => searchableEntities(store.wallets, store.transactions, ['wallet']))
const liabilities = computed(() => searchableEntities(store.liabilities, store.transactions, ['liability']))
const filtered = computed(() => filterTransactions(store.transactions, filters.value, type.value, search.value))
const filtering = computed(() => Boolean(search.value.trim() || type.value || Object.values(filters.value).some(Boolean)))
const additionalCount = computed(() => Object.values(filters.value).filter(Boolean).length)

watch(() => route.query, (query) => {
  filters.value.category = typeof query.category === 'string' ? query.category : ''
  filters.value.wallet = typeof query.wallet === 'string' ? query.wallet : ''
  filters.value.liability = typeof query.liability === 'string' ? query.liability : ''
  if (filters.value.category || filters.value.wallet || filters.value.liability) filtersOpen.value = true
}, { immediate: true })

function clearFilters() {
  search.value = ''
  type.value = ''
  filters.value = { from: '', to: '', category: '', wallet: '', liability: '' }
}
</script>

<template>
  <div class="history-page">
    <header class="history-heading">
      <div>
        <h1>История</h1>
        <p>Операции по кошелькам и обязательствам</p>
      </div>
      <button class="button secondary filter-toggle" type="button" :aria-expanded="filtersOpen" aria-controls="history-filter-panel" :class="{ selected: filtersOpen }" @click="filtersOpen = !filtersOpen">
        <SlidersHorizontal :size="17" /> <span>Фильтры</span><span v-if="additionalCount" class="filter-count">{{ additionalCount }}</span>
      </button>
    </header>

    <label class="history-search">
      <Search :size="19" aria-hidden="true" />
      <input v-model="search" type="search" placeholder="Поиск по названию или комментарию" aria-label="Поиск по названию или комментарию" />
    </label>

    <div class="history-chips" role="group" aria-label="Тип операции">
      <button class="chip" type="button" :aria-pressed="type === ''" @click="type = ''">Все операции</button>
      <button v-for="item in transactionTypes" :key="item" class="chip" type="button" :aria-pressed="type === item" @click="type = type === item ? '' : item">
        {{ transactionLabels[item] }}
      </button>
    </div>

    <div v-if="categories.length" class="history-chips" role="group" aria-label="Категория операции">
      <button class="chip" type="button" :aria-pressed="filters.category === ''" @click="filters.category = ''">Все категории</button>
      <button v-for="item in categories" :key="item.id" class="chip" type="button" :aria-pressed="filters.category === item.id" @click="filters.category = filters.category === item.id ? '' : item.id">
        {{ item.name }}
      </button>
    </div>

    <HistoryFilters v-if="filtersOpen" id="history-filter-panel" v-model="filters" :categories="categories" :wallets="wallets" :liabilities="liabilities" />

    <TransactionList v-if="filtered.length" :transactions="filtered" :masked="store.settings.hiddenAmounts" />
    <EmptyState v-else class="history-empty" :title="filtering ? 'Операции не найдены' : 'Здесь появятся операции'"
      :description="filtering ? 'Измените поисковый запрос или сбросьте фильтры.' : 'История пополняется, когда вы добавляете активы или совершаете операции.'">
      <template #icon><component :is="filtering ? Search : History" :size="25" aria-hidden="true" /></template>
      <button v-if="filtering" class="button secondary" type="button" @click="clearFilters">Сбросить фильтры</button>
      <RouterLink v-else class="button secondary" to="/">Перейти на панель</RouterLink>
    </EmptyState>
  </div>
</template>

<style scoped>
.history-page { display: grid; gap: 16px; min-width: 0; }
.history-heading { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 14px; }
.history-heading h1 { margin: 0; font-size: clamp(26px, 5vw, 34px); font-weight: 760; letter-spacing: -.035em; line-height: 1.15; }
.history-heading p { margin: 6px 0 0; font-size: 14px; color: var(--muted); }
.filter-count { display: inline-grid; place-items: center; min-width: 20px; min-height: 20px; font-size: 11px; border-radius: 50%; background: var(--accent-soft); color: var(--accent); }
.filter-toggle.selected { color: var(--accent); }
.history-search { display: flex; align-items: center; gap: 11px; min-width: 0; padding: 0 13px; border: 1px solid var(--line); border-radius: 12px; background: var(--surface); color: var(--muted); }
.history-search:focus-within { outline: 2px solid var(--accent); outline-offset: 1px; }
.history-search input { width: 100%; min-width: 0; flex: 1; background: transparent; padding: 12px 0; border: 0; outline: 0; color: var(--ink); font: inherit; }
.history-search input:focus { outline: 0; }
.history-chips { display: flex; min-width: 0; gap: 7px; overflow-x: auto; scrollbar-width: thin; padding: 3px 2px 6px; }
.history-chips + .history-chips { margin-top: -12px; }
.chip { flex: 0 0 auto; padding: 7px 12px; border: 1px solid var(--line); border-radius: 30px; color: var(--muted); background: var(--surface); font: inherit; font-size: 13px; cursor: pointer; }
.chip[aria-pressed='true'] { color: var(--accent); background: var(--accent-soft); border-color: transparent; font-weight: 650; }
.history-empty :deep(p) { max-width: 36ch; margin-bottom: 6px; font-size: 14px; }
</style>

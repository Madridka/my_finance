<script setup lang="ts">
import { computed } from 'vue'
import { format, parseISO } from 'date-fns'
import { ru } from 'date-fns/locale'
import type { Transaction } from '../../shared/types/finance'
import TransactionItem from './TransactionItem.vue'
import { mostRecentFirst } from './history'

const props = defineProps<{ transactions: readonly Transaction[]; masked: boolean }>()

const groups = computed(() => {
  const days = new Map<string, Transaction[]>()
  const ordered = [...props.transactions].sort(mostRecentFirst)
  for (const transaction of ordered) {
    const day = transaction.date.slice(0, 10)
    const entries = days.get(day) ?? []
    entries.push(transaction)
    days.set(day, entries)
  }
  return [...days].map(([day, transactions]) => ({
    day,
    label: format(parseISO(day), 'd MMMM yyyy', { locale: ru }),
    transactions,
  }))
})
</script>

<template>
  <div class="transaction-list">
    <section v-for="group in groups" :key="group.day" :aria-labelledby="`day-${group.day}`">
      <h2 :id="`day-${group.day}`"><time :datetime="group.day">{{ group.label }}</time></h2>
      <ul class="surface">
        <TransactionItem v-for="transaction in group.transactions" :key="transaction.id" :transaction="transaction" :masked="masked" />
      </ul>
    </section>
  </div>
</template>

<style scoped>
.transaction-list { display: grid; gap: 18px; }
h2 { margin: 0 0 7px 3px; font-size: 13px; color: var(--muted); font-weight: 650; }
ul { padding: 0; margin: 0; list-style: none; overflow: hidden; }
</style>

<script setup lang="ts">
import { computed } from 'vue'
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, CircleDollarSign, Coins, Landmark, Pencil, Wallet } from 'lucide-vue-next'
import FinanceIcon from '../../shared/ui/FinanceIcon.vue'
import { formatMoney } from '../../shared/lib/format'
import type { Transaction } from '../../shared/types/finance'
import { transactionLabels, transactionTitle } from './history'

const props = defineProps<{ transaction: Transaction; masked: boolean }>()

const icons = {
  income: ArrowDownLeft,
  expense: ArrowUpRight,
  transfer: ArrowLeftRight,
  adjustment: Pencil,
  assetCreation: Wallet,
  loan: Landmark,
  repayment: Landmark,
  liabilityAdjustment: Pencil,
  rateChange: Coins,
}

const reference = computed(() => {
  const { type, source, target } = props.transaction
  if (type === 'income' || type === 'loan') return source ?? target
  return target ?? source
})

const path = computed(() => {
  const { type, source, target } = props.transaction
  if (type === 'income') return target?.name
  if (type === 'expense') return source?.name
  const names = [source?.name, target?.name].filter(Boolean)
  return [...new Set(names)].join(' → ')
})

const amount = computed(() => {
  const { type, debit, credit, rateAfter } = props.transaction
  if (props.masked) return '••••'
  if (type === 'rateChange' && rateAfter !== undefined) return formatMoney(rateAfter, { symbol: '₽', decimals: rateAfter.split('.')[1]?.length ?? 0 })
  if (debit && credit && debit.currency.id !== credit.currency.id) {
    return `${formatMoney(debit.amount, debit.currency)} → ${formatMoney(credit.amount, credit.currency)}`
  }
  const singleAmount = credit ?? debit
  if (!singleAmount) return '—'
  const sign = type === 'income' ? '+' : type === 'expense' ? '−' : ''
  return `${sign}${formatMoney(singleAmount.amount, singleAmount.currency)}`
})
</script>

<template>
  <li class="transaction-item">
    <FinanceIcon v-if="reference?.icon" :icon="reference.icon" :color="reference.color" :size="36" />
    <span v-else class="transaction-icon" :class="transaction.type" aria-hidden="true">
      <component :is="icons[transaction.type] || CircleDollarSign" :size="17" />
    </span>

    <div class="transaction-info">
      <strong>{{ transactionTitle(transaction) }}</strong>
      <span v-if="path" class="transaction-path">{{ path }}</span>
      <span v-if="transaction.comment" class="transaction-comment">{{ transaction.comment }}</span>
    </div>

    <div class="transaction-value">
      <strong :class="transaction.type">{{ amount }}</strong>
      <span v-if="transaction.type === 'income' || transaction.type === 'expense'">{{ transactionLabels[transaction.type] }}</span>
    </div>
  </li>
</template>

<style scoped>
.transaction-item { display: grid; grid-template-columns: 36px minmax(0, 1fr) minmax(0, auto); align-items: start; gap: 12px; padding: 12px 16px; }
.transaction-item + .transaction-item { border-top: 1px solid var(--line); }
.transaction-icon { display: grid; place-items: center; width: 36px; height: 36px; border-radius: 50%; color: #fff; background: #6678bb; }
.transaction-icon.income { background: #299761; }
.transaction-icon.expense { background: #df5b58; }
.transaction-icon.loan, .transaction-icon.repayment, .transaction-icon.liabilityAdjustment { background: #9c60bd; }
.transaction-icon.rateChange { background: #3974d4; }
.transaction-info, .transaction-value { display: grid; gap: 3px; align-self: center; min-width: 0; }
.transaction-info strong, .transaction-value strong { font-size: 14px; line-height: 1.25; }
.transaction-info strong, .transaction-info span { overflow-wrap: anywhere; }
.transaction-info span, .transaction-value span { color: var(--muted); font-size: 12px; line-height: 1.4; }
.transaction-comment { white-space: pre-wrap; }
.transaction-value { text-align: right; max-width: 12rem; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.transaction-value strong.income { color: #16794c; }
.transaction-value strong.expense { color: #bc383d; }
@media (max-width: 480px) {
  .transaction-item { grid-template-columns: 36px minmax(0, 1fr) minmax(0, 38%); padding-inline: 12px; gap: 8px; }
  .transaction-value strong { font-size: 13px; }
}
</style>

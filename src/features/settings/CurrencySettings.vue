<script setup lang="ts">
import { ref, shallowRef } from 'vue'
import { format, parseISO } from 'date-fns'
import { ru } from 'date-fns/locale'
import { CircleDollarSign, Pencil, Plus, Trash2 } from 'lucide-vue-next'
import { useFinanceStore } from '../../entities/financeStore'
import { RUB_ID, type Currency } from '../../shared/types/finance'
import { formatMoney } from '../../shared/lib/format'
import ConfirmDialog from '../../shared/ui/ConfirmDialog.vue'
import CurrencyEditor from './CurrencyEditor.vue'

const store = useFinanceStore()
const editing = shallowRef<Currency>()
const toRemove = shallowRef<Currency>()
const editorVisible = ref(false)
const confirmVisible = ref(false)
const busy = ref(false)
const error = ref('')

function showEditor(currency?: Currency) {
  editing.value = currency
  editorVisible.value = true
}

function showRemoval(currency: Currency) {
  toRemove.value = currency
  error.value = ''
  confirmVisible.value = true
}

async function remove() {
  if (!toRemove.value || busy.value) return
  busy.value = true
  try {
    await store.removeCurrency(toRemove.value.id)
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : 'Не удалось удалить валюту.'
  } finally {
    busy.value = false
    confirmVisible.value = false
  }
}

function showRate(currency: Currency): string {
  return formatMoney(currency.rate, { symbol: '₽', decimals: currency.rate.split('.')[1]?.length ?? 0 }, store.settings.hiddenAmounts)
}
</script>

<template>
  <section class="surface currencies" aria-labelledby="currencies-heading">
    <header class="currency-heading">
      <div><span class="currency-heading-icon"><CircleDollarSign :size="19" /></span><h2 id="currencies-heading">Валюты и единицы</h2></div>
      <button class="button secondary small" type="button" @click="showEditor()"><Plus :size="16" /> Добавить</button>
    </header>

    <p class="muted currency-note">Курс вводится вручную в рублях за одну единицу.</p>
    <ul class="currency-list">
      <li v-for="currency in store.currencies" :key="currency.id">
        <span class="currency-symbol" aria-hidden="true">{{ currency.symbol }}</span>
        <div class="currency-cell">
          <strong>{{ currency.name }}</strong>
          <span class="muted">{{ currency.id === RUB_ID ? `${currency.code} · Основная валюта` : currency.code }}</span>
        </div>
        <div class="currency-rate">
          <strong>{{ showRate(currency) }}</strong>
          <span v-if="currency.id !== RUB_ID" class="muted">{{ format(parseISO(currency.updatedAt), 'd MMM yyyy', { locale: ru }) }}</span>
        </div>
        <div v-if="currency.id !== RUB_ID" class="currency-row-actions">
          <button class="icon-button" type="button" :aria-label="`Редактировать ${currency.name}`" @click="showEditor(currency)"><Pencil :size="16" /></button>
          <button class="icon-button" type="button" :aria-label="`Удалить ${currency.name}`" @click="showRemoval(currency)"><Trash2 :size="16" /></button>
        </div>
      </li>
    </ul>
    <p v-if="error" class="error-message" role="alert">{{ error }}</p>

    <CurrencyEditor v-model:visible="editorVisible" :currency="editing" />
    <ConfirmDialog v-model:visible="confirmVisible" title="Удалить валюту?" :message="`Валюта «${toRemove?.name ?? ''}» будет удалена из настроек.`" confirm-label="Удалить" danger :busy="busy" @confirm="remove" />
  </section>
</template>

<style scoped>
.currencies { display: grid; align-content: start; gap: 12px; padding: 18px; }
.currency-heading, .currency-heading > div { display: flex; align-items: center; gap: 10px; }
.currency-heading { justify-content: space-between; flex-wrap: wrap; }
.currency-heading h2 { margin: 0; font-size: 15px; font-weight: 740; }
.currency-heading-icon { flex: 0 0 35px; display: grid; place-items: center; width: 35px; height: 35px; border-radius: 10px; color: var(--accent); background: var(--accent-soft); }
.currency-note { margin: 0; font-size: 13px; }
.currency-list { display: grid; gap: 0; margin: 0; padding: 0; list-style: none; }
.currency-list li { display: grid; grid-template-columns: 35px minmax(0, 1fr) minmax(0, auto) auto; align-items: center; column-gap: 9px; padding: 9px 0; border-top: 1px solid var(--line); }
.currency-symbol { display: grid; place-items: center; width: 35px; height: 35px; border-radius: 50%; color: var(--accent); background: var(--accent-soft); font-size: 13px; font-weight: 650; overflow: hidden; white-space: nowrap; }
.currency-cell, .currency-rate { display: grid; gap: 3px; min-width: 0; overflow-wrap: anywhere; }
.currency-cell strong, .currency-rate strong { font-size: 13px; }
.currency-cell span, .currency-rate span { font-size: 11px; }
.currency-rate { text-align: right; max-width: 10rem; }
.currency-row-actions { display: flex; }
.currency-row-actions .icon-button { min-width: 34px; min-height: 34px; padding: 5px; }
.currency-row-actions .icon-button:last-child:hover { color: #bc383d; }
@media (max-width: 400px) {
  .currency-list li { grid-template-columns: 30px minmax(0, 1fr) minmax(0, 38%); row-gap: 6px; }
  .currency-symbol { width: 30px; height: 30px; }
  .currency-row-actions { grid-column: 2 / -1; justify-self: end; }
}
</style>

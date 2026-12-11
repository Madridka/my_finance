<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import Dialog from 'primevue/dialog'
import { dialogPt } from '../../shared/ui/modal'
import { useFinanceStore } from '../../entities/financeStore'
import type { Currency, CurrencyInput } from '../../shared/types/finance'

const props = defineProps<{ currency?: Currency }>()
const visible = defineModel<boolean>('visible', { required: true })
const store = useFinanceStore()
const form = reactive({ name: '', code: '', symbol: '', rate: '', decimals: '2' })
const error = ref('')
const busy = ref(false)

watch(visible, (open) => {
  if (!open) return
  const currency = props.currency
  Object.assign(form, currency ? {
    name: currency.name, code: currency.code, symbol: currency.symbol, rate: currency.rate, decimals: String(currency.decimals),
  } : { name: '', code: '', symbol: '', rate: '', decimals: '2' })
  error.value = ''
}, { immediate: true })

async function save() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  const input: CurrencyInput = {
    ...(props.currency ? { id: props.currency.id } : {}),
    name: form.name.trim(),
    code: form.code.trim().toUpperCase(),
    symbol: form.symbol.trim(),
    rate: form.rate.trim().replace(',', '.'),
    decimals: Number(form.decimals),
  }
  try {
    await store.saveCurrency(input)
    visible.value = false
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : 'Не удалось сохранить валюту.'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <Dialog :visible="visible" :header="currency ? 'Редактировать валюту' : 'Новая валюта'" :pt="dialogPt" modal block-scroll :draggable="false" :closable="!busy" :close-on-escape="!busy"
    :style="{ width: 'min(28rem, calc(100vw - 2rem))' }" @update:visible="!busy && (visible = $event)">
    <form class="currency-form" @submit.prevent="save">
      <label class="field">
        Название
        <input v-model="form.name" placeholder="Доллар США" maxlength="80" required :disabled="busy" />
      </label>
      <div class="currency-form-grid">
        <label class="field">
          Код
          <input v-model="form.code" placeholder="USD" autocapitalize="characters" maxlength="12" required :disabled="busy" />
        </label>
        <label class="field">
          Символ
          <input v-model="form.symbol" placeholder="$" maxlength="12" required :disabled="busy" />
        </label>
      </div>
      <div class="currency-form-grid">
        <label class="field">
          Стоимость 1 ед. в ₽
          <input v-model="form.rate" inputmode="decimal" placeholder="0,00" maxlength="80" required :disabled="busy" />
        </label>
        <label class="field">
          Знаков после запятой
          <input v-model="form.decimals" type="number" inputmode="numeric" min="0" max="18" step="1" required :disabled="busy" />
        </label>
      </div>
      <p v-if="error" class="error-message" role="alert">{{ error }}</p>
      <div class="currency-actions">
        <button class="button secondary" type="button" :disabled="busy" @click="visible = false">Отмена</button>
        <button class="button primary" type="submit" :disabled="busy">{{ busy ? 'Сохранение…' : 'Сохранить' }}</button>
      </div>
    </form>
  </Dialog>
</template>

<style scoped>
.currency-form { display: grid; gap: 14px; }
.currency-form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.currency-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 6px; }
@media (max-width: 360px) { .currency-form-grid { grid-template-columns: minmax(0, 1fr); } }
</style>

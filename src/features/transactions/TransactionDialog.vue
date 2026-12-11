<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { ArrowRight } from 'lucide-vue-next'
import { useFinanceStore } from '../../entities/financeStore'
import { today } from '../../shared/lib/financeDates'
import { formatMoney } from '../../shared/lib/format'
import type { EntityKind, EntityRef, OperationDraft, OperationKind } from '../../shared/types/finance'
import AmountInput from '../../shared/ui/AmountInput.vue'
import FinanceIcon from '../../shared/ui/FinanceIcon.vue'
import TransactionBottomSheet from './TransactionBottomSheet.vue'

const visible = defineModel<boolean>('visible', { required: true })
const props = defineProps<{ initial?: Partial<OperationDraft> }>()
const store = useFinanceStore()

type EndpointField = { kind: EntityKind; label: string }
type OperationFields = { label: string; source?: EndpointField; target: EndpointField }
type Choice = { id: string; name: string; icon: string; color: string; currencyId?: string }

const operationFields: Record<OperationKind, OperationFields> = {
  income: {
    label: 'Доход',
    source: { kind: 'income', label: 'Категория доходов' },
    target: { kind: 'wallet', label: 'Кошелёк зачисления' },
  },
  expense: {
    label: 'Расход',
    source: { kind: 'wallet', label: 'Кошелёк списания' },
    target: { kind: 'expense', label: 'Категория расходов' },
  },
  transfer: {
    label: 'Перевод',
    source: { kind: 'wallet', label: 'Кошелёк списания' },
    target: { kind: 'wallet', label: 'Кошелёк зачисления' },
  },
  loan: {
    label: 'Получение займа',
    source: { kind: 'liability', label: 'Обязательство' },
    target: { kind: 'wallet', label: 'Кошелёк зачисления' },
  },
  repayment: {
    label: 'Погашение задолженности',
    source: { kind: 'wallet', label: 'Кошелёк списания' },
    target: { kind: 'liability', label: 'Обязательство' },
  },
  adjustment: { label: 'Корректировка баланса', target: { kind: 'wallet', label: 'Кошелёк' } },
  liabilityAdjustment: {
    label: 'Корректировка задолженности',
    target: { kind: 'liability', label: 'Обязательство' },
  },
}

const form = reactive({
  type: 'income' as OperationKind,
  sourceId: '', targetId: '', sourceGroup: '', targetGroup: '',
  amount: '', debit: '', credit: '',
  adjustment: 'add' as NonNullable<OperationDraft['adjustment']>,
  date: '', comment: '',
})
const submitting = ref(false)
const submitError = ref('')
const config = computed(() => operationFields[form.type])
const isAdjustment = computed(() => form.type === 'adjustment' || form.type === 'liabilityAdjustment')

function selectEndpoint(reference: EntityRef | undefined, field: EndpointField | undefined) {
  if (!reference || !field) return { id: '', group: '' }
  if (reference.kind === field.kind) return { id: reference.id, group: '' }
  if (reference.kind === 'walletCategory' && field.kind === 'wallet') {
    const members = store.wallets.filter((wallet) => wallet.parentId === reference.id)
    return { id: members.length === 1 ? members[0]?.id ?? '' : '', group: reference.id }
  }
  return { id: '', group: '' }
}

watch([visible, () => props.initial], () => {
  if (!visible.value) return
  const initial = props.initial
  const type = initial?.type ?? 'income'
  const source = selectEndpoint(initial?.source, operationFields[type].source)
  const target = selectEndpoint(initial?.target, operationFields[type].target)
  Object.assign(form, {
    type, sourceId: source.id, targetId: target.id, sourceGroup: source.group, targetGroup: target.group,
    amount: initial?.amount ?? initial?.debit ?? initial?.credit ?? '',
    debit: initial?.debit ?? '', credit: initial?.credit ?? '',
    adjustment: initial?.adjustment ?? 'add', date: initial?.date ?? today(),
    comment: initial?.comment ?? '',
  })
  submitError.value = ''
}, { immediate: true })

function changeType(event: Event) {
  const next = (event.target as HTMLSelectElement).value as OperationKind
  if (config.value.source?.kind !== operationFields[next].source?.kind) {
    form.sourceId = ''
    form.sourceGroup = ''
  }
  if (config.value.target.kind !== operationFields[next].target.kind) {
    form.targetId = ''
    form.targetGroup = ''
  }
  form.type = next
  form.amount = ''
  form.debit = ''
  form.credit = ''
  submitError.value = ''
}

watch(() => form.sourceId, (sourceId) => {
  if (form.type === 'transfer' && sourceId === form.targetId) form.targetId = ''
})

function options(kind: EntityKind | undefined, groupId: string): Choice[] {
  switch (kind) {
    case 'income': return store.incomeCategories
    case 'expense': return store.expenseCategories
    case 'wallet': return groupId ? store.wallets.filter((wallet) => wallet.parentId === groupId) : store.wallets
    case 'liability': return store.liabilities.filter((liability) => liability.status === 'active')
    case 'walletCategory': return store.walletCategories
    default: return []
  }
}

const sourceChoices = computed(() => options(config.value.source?.kind, form.sourceGroup))
const targetChoices = computed(() =>
  options(config.value.target.kind, form.targetGroup)
    .filter((item) => form.type !== 'transfer' || item.id !== form.sourceId),
)
const source = computed(() => sourceChoices.value.find((item) => item.id === form.sourceId))
const target = computed(() => targetChoices.value.find((item) => item.id === form.targetId))
const sourceCurrency = computed(() => store.currencies.find((item) => item.id === source.value?.currencyId))
const targetCurrency = computed(() => store.currencies.find((item) => item.id === target.value?.currencyId))
const usesTwoAmounts = computed(() =>
  Boolean(sourceCurrency.value && targetCurrency.value && sourceCurrency.value.id !== targetCurrency.value.id),
)
const amountCurrency = computed(() => sourceCurrency.value ?? targetCurrency.value)
const previewSource = computed(() => source.value ?? {
  name: groupName(form.sourceGroup) || config.value.source?.label || config.value.label,
  icon: isAdjustment.value ? 'receipt' : 'wallet', color: '#81819B',
})
const previewTarget = computed(() => target.value ?? {
  name: groupName(form.targetGroup) || config.value.target.label,
  icon: 'wallet', color: '#81819B',
})

function groupName(id: string) {
  return store.walletCategories.find((item) => item.id === id)?.name
}

function choiceLabel(choice: Choice, kind: EntityKind, groupId: string) {
  if (kind !== 'wallet' || groupId) return choice.name
  const parentId = store.wallets.find((wallet) => wallet.id === choice.id)?.parentId
  const parent = parentId ? groupName(parentId) : undefined
  return parent ? `${parent} · ${choice.name}` : choice.name
}

const draft = computed<OperationDraft | undefined>(() => {
  if (!target.value || (config.value.source && !source.value) || !form.date) return undefined
  if (usesTwoAmounts.value ? !form.debit.trim() || !form.credit.trim() : !form.amount.trim()) return undefined
  const result: OperationDraft = {
    type: form.type,
    target: { kind: config.value.target.kind, id: target.value.id },
    date: form.date,
    comment: form.comment.trim(),
  }
  if (config.value.source && source.value) result.source = { kind: config.value.source.kind, id: source.value.id }
  if (isAdjustment.value) result.adjustment = form.adjustment
  if (usesTwoAmounts.value) {
    result.debit = form.debit
    result.credit = form.credit
  } else {
    result.amount = form.amount
  }
  return result
})

const preview = computed(() => {
  if (!draft.value) return { result: undefined, error: '' }
  try {
    return { result: store.previewOperation(draft.value), error: '' }
  } catch (reason) {
    return { result: undefined, error: reason instanceof Error ? reason.message : 'Уточните параметры операции.' }
  }
})

async function submit() {
  if (!draft.value || !preview.value.result || submitting.value) return
  submitting.value = true
  submitError.value = ''
  try {
    await store.commitOperation(draft.value)
    visible.value = false
  } catch (reason) {
    submitError.value = reason instanceof Error ? reason.message : 'Не удалось сохранить операцию.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <TransactionBottomSheet v-model:visible="visible" title="Финансовая операция" :busy="submitting">
    <form class="modal-form" @submit.prevent="submit" @input="submitError = ''">
      <div class="transaction-route" aria-label="Источник и получатель">
        <div>
          <FinanceIcon :icon="previewSource.icon" :color="previewSource.color" :size="42" />
          <span>{{ previewSource.name }}</span>
        </div>
        <ArrowRight :size="19" aria-hidden="true" />
        <div>
          <FinanceIcon :icon="previewTarget.icon" :color="previewTarget.color" :size="42" />
          <span>{{ previewTarget.name }}</span>
        </div>
      </div>
      <label class="field">
        <span>Тип операции</span>
        <select :value="form.type" @change="changeType">
          <option v-for="(operation, type) in operationFields" :key="type" :value="type">{{ operation.label }}</option>
        </select>
      </label>
      <div class="form-grid">
        <label v-if="config.source" class="field">
          <span>{{ config.source.label }}</span>
          <select v-model="form.sourceId" required :disabled="!sourceChoices.length">
            <option value="" disabled>{{ sourceChoices.length ? 'Выберите источник' : 'Нет доступных элементов' }}</option>
            <option v-for="choice in sourceChoices" :key="choice.id" :value="choice.id">
              {{ choiceLabel(choice, config.source.kind, form.sourceGroup) }}
            </option>
          </select>
        </label>
        <label class="field">
          <span>{{ config.target.label }}</span>
          <select v-model="form.targetId" required :disabled="!targetChoices.length">
            <option value="" disabled>{{ targetChoices.length ? 'Выберите получателя' : 'Нет доступных элементов' }}</option>
            <option v-for="choice in targetChoices" :key="choice.id" :value="choice.id">
              {{ choiceLabel(choice, config.target.kind, form.targetGroup) }}
            </option>
          </select>
        </label>
        <label v-if="isAdjustment" class="field">
          <span>Способ корректировки</span>
          <select v-model="form.adjustment">
            <option value="add">Прибавить сумму</option>
            <option value="subtract">Вычесть сумму</option>
            <option value="set">Установить остаток</option>
          </select>
        </label>
      </div>
      <div v-if="usesTwoAmounts" class="form-grid">
        <AmountInput v-model="form.debit" :currency="sourceCurrency?.code"
          :label="form.type === 'loan' ? 'Увеличение долга' : 'Сумма списания'" />
        <AmountInput v-model="form.credit" :currency="targetCurrency?.code"
          :label="form.type === 'repayment' ? 'Уменьшение долга' : 'Сумма зачисления'" />
      </div>
      <AmountInput v-else v-model="form.amount" :currency="amountCurrency?.code"
        :label="isAdjustment && form.adjustment === 'set' ? 'Новый остаток' : 'Сумма'" />
      <label class="field">
        <span>Дата операции</span>
        <input v-model="form.date" type="date" required>
      </label>
      <label class="field">
        <span>Комментарий</span>
        <textarea v-model="form.comment" rows="2" maxlength="1000" />
      </label>
      <div v-if="preview.result" class="transaction-preview" aria-live="polite">
        <strong>После операции</strong>
        <dl>
          <div v-for="(change, index) in preview.result.changes" :key="index">
            <dt>{{ change.name }}</dt>
            <dd>
              <span>{{ formatMoney(change.before, change.currency, store.settings.hiddenAmounts) }}</span>
              <ArrowRight :size="13" aria-hidden="true" />
              <b>{{ formatMoney(change.after, change.currency, store.settings.hiddenAmounts) }}</b>
            </dd>
          </div>
          <div class="transaction-preview__capital">
            <dt>Изменение чистого капитала</dt>
            <dd><b>{{ formatMoney(preview.result.capitalDelta, undefined, store.settings.hiddenAmounts) }}</b></dd>
          </div>
        </dl>
      </div>
      <p v-if="preview.error || submitError" class="error-message" role="alert">{{ submitError || preview.error }}</p>
      <div class="modal-form__actions">
        <button type="button" class="button secondary" :disabled="submitting" @click="visible = false">Отмена</button>
        <button type="submit" class="button primary" :disabled="submitting || !preview.result">Подтвердить</button>
      </div>
    </form>
  </TransactionBottomSheet>
</template>

<style scoped>
.transaction-route {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  gap: .75rem;
  align-items: start;
  padding: .8rem 1rem;
  border: 1px solid var(--line);
  border-radius: .85rem;
  background: var(--background);
}
.transaction-route > div { display: grid; justify-items: center; gap: .4rem; text-align: center; font-size: .79rem; overflow-wrap: anywhere; }
.transaction-route > svg { margin-top: .65rem; color: var(--muted); }
.transaction-preview { display: grid; gap: .45rem; padding: .75rem; background: var(--background); border-radius: .75rem; font-size: .82rem; }
.transaction-preview dl { margin: 0; display: grid; gap: .35rem; }
.transaction-preview dl > div { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .25rem .6rem; }
.transaction-preview dt { overflow-wrap: anywhere; }
.transaction-preview dd { margin: 0; display: flex; flex-wrap: wrap; align-items: center; gap: .3rem; font-variant-numeric: tabular-nums; }
.transaction-preview dd span, .transaction-preview dd svg { color: var(--muted); }
.transaction-preview__capital { border-top: 1px solid var(--line); padding-top: .35rem; }
</style>

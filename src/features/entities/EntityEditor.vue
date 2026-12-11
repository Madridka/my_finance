<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import Dialog from 'primevue/dialog'
import { useFinanceStore } from '../../entities/financeStore'
import { formatMoney } from '../../shared/lib/format'
import type { CustomField, EntityInput, EntityKind, EntityRef } from '../../shared/types/finance'
import AmountInput from '../../shared/ui/AmountInput.vue'
import ColorPicker from '../../shared/ui/ColorPicker.vue'
import CurrencySelect from '../../shared/ui/CurrencySelect.vue'
import CustomFieldsEditor from '../../shared/ui/CustomFieldsEditor.vue'
import FinanceIcon from '../../shared/ui/FinanceIcon.vue'
import IconPicker from '../../shared/ui/IconPicker.vue'
import { dialogPt } from '../../shared/ui/modal'

const visible = defineModel<boolean>('visible', { required: true })
const props = defineProps<{
  kind: EntityKind
  entityId?: string
  parentId?: string
  defaults?: { name?: string; icon?: string; color?: string }
}>()
const emit = defineEmits<{ saved: [entity: EntityRef] }>()
const store = useFinanceStore()

const variants = {
  income: { create: 'Новая категория доходов', edit: 'Категория доходов', icon: 'briefcase', color: '#43B649' },
  expense: { create: 'Новая категория расходов', edit: 'Категория расходов', icon: 'shopping-cart', color: '#EF5350' },
  wallet: { create: 'Новый кошелёк или актив', edit: 'Кошелёк или актив', icon: 'wallet', color: '#1688F5' },
  walletCategory: { create: 'Новая группа кошельков', edit: 'Группа кошельков', icon: 'layers', color: '#1688F5' },
  liability: { create: 'Новое обязательство', edit: 'Обязательство', icon: 'hand-coins', color: '#A343BE' },
} satisfies Record<EntityKind, { create: string; edit: string; icon: string; color: string }>

const form = reactive({
  name: '', icon: '', color: '', comment: '', parentId: '', currencyId: '',
  balance: '0', initialAmount: '', customFields: [] as CustomField[],
})
const submitting = ref(false)
const error = ref('')
const variant = computed(() => variants[props.kind])
const hasMoney = computed(() => props.kind === 'wallet' || props.kind === 'liability')
const editing = computed(() => Boolean(props.entityId))
const currency = computed(() => store.currencies.find((item) => item.id === form.currencyId))
const validHex = computed(() => /^#[0-9a-f]{6}$/i.test(form.color))
const walletGroups = computed(() => [...store.walletCategories].sort((a, b) => a.order - b.order))

const item = computed(() => {
  switch (props.kind) {
    case 'income': return store.incomeCategories.find((entry) => entry.id === props.entityId)
    case 'expense': return store.expenseCategories.find((entry) => entry.id === props.entityId)
    case 'wallet': return store.wallets.find((entry) => entry.id === props.entityId)
    case 'walletCategory': return store.walletCategories.find((entry) => entry.id === props.entityId)
    case 'liability': return store.liabilities.find((entry) => entry.id === props.entityId)
  }
})

const preview = computed(() => {
  if (!hasMoney.value) return ''
  try {
    return formatMoney(form.balance.trim().replace(',', '.') || '0', currency.value, store.settings.hiddenAmounts)
  } catch {
    return '—'
  }
})

watch([visible, () => props.entityId, () => props.kind, () => props.parentId], () => {
  if (!visible.value) return
  const entry = item.value
  Object.assign(form, {
    name: entry?.name ?? props.defaults?.name ?? '',
    icon: entry?.icon ?? props.defaults?.icon ?? variant.value.icon,
    color: entry?.color ?? props.defaults?.color ?? variant.value.color,
    comment: entry?.comment ?? '',
    parentId: entry && 'parentId' in entry ? entry.parentId ?? '' : props.parentId ?? '',
    currencyId: entry && 'currencyId' in entry
      ? entry.currencyId
      : store.currencies.find((current) => current.code === 'RUB')?.id ?? store.currencies[0]?.id ?? '',
    balance: entry && 'balance' in entry ? entry.balance : '0',
    initialAmount: entry && 'initialAmount' in entry ? entry.initialAmount ?? '' : '',
    customFields: entry && 'customFields' in entry ? entry.customFields.map((field) => ({ ...field })) : [],
  })
  error.value = ''
}, { immediate: true })

function updateVisible(value: boolean) {
  if (!submitting.value) visible.value = value
}

async function submit() {
  if (submitting.value) return
  if (!form.name.trim()) {
    error.value = 'Введите название.'
    return
  }
  if (!validHex.value) {
    error.value = 'Введите цвет в формате #RRGGBB.'
    return
  }

  const input: EntityInput = {
    id: props.entityId,
    kind: props.kind,
    name: form.name.trim(),
    icon: form.icon,
    color: form.color,
    comment: form.comment.trim(),
  }
  if (props.kind === 'wallet') input.parentId = form.parentId || undefined
  if (hasMoney.value) {
    input.currencyId = form.currencyId
    if (!editing.value) input.balance = form.balance
    input.customFields = form.customFields.map((field) => ({ ...field, name: field.name.trim() }))
  }
  if (props.kind === 'liability') input.initialAmount = form.initialAmount.trim()

  submitting.value = true
  error.value = ''
  try {
    const saved = await store.saveEntity(input)
    visible.value = false
    emit('saved', { kind: props.kind, id: saved.id })
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : 'Не удалось сохранить изменения.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <Dialog :visible="visible" :header="editing ? variant.edit : variant.create" :pt="dialogPt" modal block-scroll
    :draggable="false" :closable="!submitting" :close-on-escape="!submitting" @update:visible="updateVisible">
    <form class="modal-form" @submit.prevent="submit">
      <div class="editor-preview">
        <span>{{ form.name.trim() || 'Название' }}</span>
        <FinanceIcon :icon="form.icon" :color="validHex ? form.color : variant.color" />
        <strong v-if="preview">{{ preview }}</strong>
      </div>
      <label class="field">
        <span>Название</span>
        <input v-model="form.name" required maxlength="80" autocomplete="off" autofocus>
      </label>
      <div v-if="hasMoney" class="form-grid">
        <CurrencySelect v-model="form.currencyId" :currencies="store.currencies" />
        <AmountInput v-if="!editing" v-model="form.balance" :currency="currency?.code"
          :label="kind === 'liability' ? 'Текущий остаток' : 'Начальный баланс'" />
        <AmountInput v-if="kind === 'liability'" v-model="form.initialAmount" :currency="currency?.code"
          label="Первоначальная сумма" :required="false" />
        <label v-if="kind === 'wallet'" class="field">
          <span>Группа кошельков</span>
          <select v-model="form.parentId">
            <option value="">Без группы</option>
            <option v-for="group in walletGroups" :key="group.id" :value="group.id">{{ group.name }}</option>
          </select>
        </label>
      </div>
      <label class="field">
        <span>Комментарий</span>
        <textarea v-model="form.comment" rows="2" maxlength="1000" />
      </label>
      <ColorPicker v-model="form.color" />
      <IconPicker v-model="form.icon" />
      <CustomFieldsEditor v-if="hasMoney" v-model="form.customFields" />
      <p v-if="error" class="error-message" role="alert">{{ error }}</p>
      <div class="modal-form__actions">
        <button type="button" class="button secondary" :disabled="submitting" @click="updateVisible(false)">Отмена</button>
        <button type="submit" class="button primary" :disabled="submitting">Сохранить</button>
      </div>
    </form>
  </Dialog>
</template>

<style scoped>
.editor-preview {
  display: grid;
  justify-items: center;
  gap: .35rem;
  padding: .8rem 1rem;
  border: 1px solid var(--line);
  border-radius: .85rem;
  background: var(--background);
  font-size: .82rem;
  text-align: center;
  overflow-wrap: anywhere;
}
.editor-preview strong { font-variant-numeric: tabular-nums; }
</style>

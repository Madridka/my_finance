<script setup lang="ts">
import { ArrowDownLeft, ArrowLeft, ArrowLeftRight, ArrowUpRight, CheckCircle2, History, Pencil, Plus, SlidersHorizontal, Trash2 } from 'lucide-vue-next'
import { computed, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { periodTotals, rubValue, walletCategoryTotal } from '../entities/BalanceService'
import { useFinanceStore } from '../entities/financeStore'
import { entityKey, entityPath, financialDrop, isOperationSource, panelMonth } from '../features/dashboard/presentation'
import { useFinanceDrag } from '../features/dashboard/useFinanceDrag'
import EntityEditor from '../features/entities/EntityEditor.vue'
import TransactionList from '../features/history/TransactionList.vue'
import { mostRecentFirst } from '../features/history/history'
import TransactionDialog from '../features/transactions/TransactionDialog.vue'
import { formatMoney } from '../shared/lib/format'
import type { CustomField, EntityKind, FinanceEntity, OperationDraft } from '../shared/types/finance'
import ConfirmDialog from '../shared/ui/ConfirmDialog.vue'
import FinanceIcon from '../shared/ui/FinanceIcon.vue'
import EmptyState from '../widgets/EmptyState.vue'
import FinanceGrid from '../widgets/FinanceGrid.vue'
import FinanceTile from '../widgets/FinanceTile.vue'
import MonthPicker from '../widgets/MonthPicker.vue'

const props = defineProps<{ kind: string; id: string }>()
const store = useFinanceStore()
const router = useRouter()
const editVisible = ref(false)
const addVisible = ref(false)
const operationVisible = ref(false)
const confirmVisible = ref(false)
const operation = ref<Partial<OperationDraft>>({})
const confirmation = ref<'close' | 'remove'>('remove')
const busy = ref(false)
const errorMessage = ref('')

const labels: Record<EntityKind, string> = {
  income: 'Категория доходов', expense: 'Категория расходов', wallet: 'Кошелёк или актив', walletCategory: 'Группа кошельков', liability: 'Обязательство',
}
const entity = computed<FinanceEntity | undefined>(() => {
  switch (props.kind) {
    case 'income': return store.incomeCategories.find((item) => item.id === props.id)
    case 'expense': return store.expenseCategories.find((item) => item.id === props.id)
    case 'wallet': return store.wallets.find((item) => item.id === props.id)
    case 'walletCategory': return store.walletCategories.find((item) => item.id === props.id)
    case 'liability': return store.liabilities.find((item) => item.id === props.id)
    default: return undefined
  }
})
const parent = computed(() => {
  const current = entity.value
  return current?.kind === 'wallet' ? store.walletCategories.find((group) => group.id === current.parentId) : undefined
})
const children = computed(() => entity.value?.kind === 'walletCategory'
  ? store.wallets.filter((wallet) => wallet.parentId === props.id).sort((a, b) => a.order - b.order)
  : [])
const dragTargets = computed(() => {
  if (!children.value.length) return []
  return [
    ...store.wallets.filter((wallet) => !wallet.parentId),
    ...store.walletCategories.filter((group) => group.id !== props.id && store.wallets.some((wallet) => wallet.parentId === group.id)),
    ...store.incomeCategories, ...store.expenseCategories,
    ...store.liabilities.filter((liability) => liability.status === 'active'),
  ]
})
const dragNodes = computed(() => new Map([...children.value, ...dragTargets.value].map((item) => [entityKey(item), item])))
const settings = computed(() => store.settings)
const periods = computed(() => periodTotals(store.transactions, panelMonth.value))
const currency = computed(() => {
  const current = entity.value
  if (current?.kind === 'wallet' || current?.kind === 'liability') return store.currencies.find((item) => item.id === current.currencyId)
  return undefined
})
const history = computed(() => {
  const ids = new Set([props.id, ...children.value.map((wallet) => wallet.id)])
  return store.transactions.filter((item) => (!!item.source && ids.has(item.source.id)) || (!!item.target && ids.has(item.target.id)))
    .sort(mostRecentFirst)
})
const historyQuery = computed(() => {
  if (props.kind === 'wallet' || props.kind === 'liability') return { [props.kind]: props.id }
  if (props.kind === 'income' || props.kind === 'expense') return { category: props.id }
  return {}
})
const confirmMessage = computed(() => {
  if (confirmation.value === 'close') return 'Остаток задолженности будет обнулён вручную. Закрытие появится в истории.'
  if (entity.value?.kind === 'walletCategory') return 'Кошельки из группы переместятся на основной уровень. История операций сохранится.'
  return `Элемент «${entity.value?.name ?? ''}» будет удалён. История операций сохранится.`
})

function openOperation(draft: Partial<OperationDraft>) {
  operation.value = draft
  operationVisible.value = true
}

function amount(item: FinanceEntity) {
  const hidden = settings.value.hiddenAmounts
  if (item.kind === 'walletCategory') return formatMoney(walletCategoryTotal(item.id, store.wallets, store.currencies), undefined, hidden)
  if (item.kind === 'wallet' || item.kind === 'liability') return formatMoney(item.balance, store.currencies.find((entry) => entry.id === item.currencyId), hidden)
  return formatMoney(periods.value.byCategory[item.id] ?? '0', undefined, hidden)
}

function fieldText(field: CustomField) {
  if (field.type === 'boolean') return field.value ? 'Да' : 'Нет'
  if (field.type === 'percent' && field.value) return `${field.value} %`
  return field.value || '—'
}

function validDrop(source: string, target: string) {
  const from = dragNodes.value.get(source)
  const to = dragNodes.value.get(target)
  return from && to ? financialDrop(from, to, store.wallets) : undefined
}

const { active: activeDrag, cancel } = useFinanceDrag((key) => {
  const item = dragNodes.value.get(key)
  return !operationVisible.value && !editVisible.value && !addVisible.value && !confirmVisible.value
    && !!item && isOperationSource(item, store.wallets)
}, (source, target) => !!validDrop(source, target), (source, target) => {
  const from = dragNodes.value.get(source)
  const to = dragNodes.value.get(target)
  const type = validDrop(source, target)
  if (type && from && to) openOperation({ type, source: { id: from.id, kind: from.kind }, target: { id: to.id, kind: to.kind } })
})
const dragIcon = computed(() => activeDrag.value && dragNodes.value.get(activeDrag.value.key))

function dropState(key: string) {
  const drag = activeDrag.value
  if (!drag) return undefined
  if (drag.key === key) return 'source'
  if (drag.target === key) return 'over'
  return validDrop(drag.key, key) ? 'allowed' : 'blocked'
}

watch(() => props.id, () => { errorMessage.value = ''; cancel() })

function confirm(action: 'close' | 'remove') {
  confirmation.value = action
  errorMessage.value = ''
  confirmVisible.value = true
}

async function applyConfirmation() {
  const current = entity.value
  if (!current || busy.value) return
  const returnTo = parent.value ? entityPath(parent.value) : { name: 'dashboard' }
  busy.value = true
  errorMessage.value = ''
  try {
    if (confirmation.value === 'close') await store.closeLiability(current.id)
    else {
      await store.removeEntity(current)
      await router.push(returnTo)
    }
    confirmVisible.value = false
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : 'Не удалось сохранить изменение.'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div>
    <RouterLink class="detail-return" :to="parent ? entityPath(parent) : { name: 'dashboard' }">
      <ArrowLeft :size="17" aria-hidden="true" />{{ parent?.name ?? 'Панель' }}
    </RouterLink>
    <EmptyState v-if="!entity" title="Элемент не найден" />
    <template v-else>
      <header class="page-heading">
        <h1 class="entity-heading">{{ entity.name }}</h1>
        <div class="page-actions">
          <MonthPicker v-if="entity.kind === 'income' || entity.kind === 'expense'" v-model="panelMonth" />
          <button type="button" class="button secondary" @click="editVisible = true"><Pencil :size="17" />Изменить</button>
        </div>
      </header>

      <div class="detail-stack">
        <section class="surface detail-card" :aria-label="labels[entity.kind]">
          <div class="detail-intro">
            <FinanceIcon :icon="entity.icon" :color="entity.color" :size="52" />
            <div>
              <p class="muted">{{ labels[entity.kind] }}<template v-if="entity.kind === 'liability'"> · {{ entity.status === 'closed' ? 'Закрыто' : 'Активно' }}</template></p>
              <p class="detail-amount">{{ amount(entity) }}</p>
              <p v-if="(entity.kind === 'wallet' || entity.kind === 'liability') && currency?.code !== 'RUB'" class="muted tabular">
                {{ formatMoney(rubValue(entity.balance, entity.currencyId, store.currencies), undefined, settings.hiddenAmounts) }} в рублях
              </p>
              <p v-if="entity.kind === 'liability' && entity.initialAmount !== undefined" class="muted">
                Первоначальная сумма {{ formatMoney(entity.initialAmount, currency, settings.hiddenAmounts) }}
              </p>
            </div>
          </div>

          <p v-if="entity.comment" class="detail-comment">{{ entity.comment }}</p>
          <dl v-if="'customFields' in entity && entity.customFields.length" class="detail-fields">
            <div v-for="field in entity.customFields" :key="field.id">
              <dt>{{ field.name }}</dt>
              <dd>
                <a v-if="field.type === 'url' && typeof field.value === 'string' && /^https?:\/\//i.test(field.value)" :href="field.value.trim()" target="_blank" rel="noopener noreferrer">{{ field.value }}</a>
                <span v-else class="detail-field-value">{{ fieldText(field) }}</span>
              </dd>
            </div>
          </dl>

          <div class="page-actions">
            <button v-if="entity.kind === 'income'" type="button" class="button primary" @click="openOperation({ type: 'income', source: entity })"><ArrowDownLeft :size="17" />Записать доход</button>
            <button v-if="entity.kind === 'expense'" type="button" class="button primary" @click="openOperation({ type: 'expense', target: entity })"><ArrowUpRight :size="17" />Записать расход</button>
            <template v-if="entity.kind === 'wallet' || entity.kind === 'walletCategory'">
              <button v-if="entity.kind === 'wallet' || children.length" type="button" class="button primary" @click="openOperation({ type: 'transfer', source: entity })"><ArrowLeftRight :size="17" />Перевести</button>
              <button v-if="entity.kind === 'wallet'" type="button" class="button secondary" @click="openOperation({ type: 'adjustment', target: entity })"><SlidersHorizontal :size="17" />Изменить баланс</button>
              <button v-if="entity.kind === 'walletCategory'" type="button" class="button secondary" @click="addVisible = true"><Plus :size="17" />Добавить актив</button>
            </template>
            <template v-if="entity.kind === 'liability' && entity.status === 'active'">
              <button type="button" class="button primary" @click="openOperation({ type: 'repayment', target: entity })"><ArrowUpRight :size="17" />Погасить</button>
              <button type="button" class="button secondary" @click="openOperation({ type: 'loan', source: entity })"><ArrowDownLeft :size="17" />Получить заём</button>
              <button type="button" class="button secondary" @click="openOperation({ type: 'liabilityAdjustment', target: entity })"><SlidersHorizontal :size="17" />Изменить остаток</button>
              <button type="button" class="button secondary" @click="confirm('close')"><CheckCircle2 :size="17" />Закрыть</button>
            </template>
          </div>
        </section>

        <section v-if="entity.kind === 'walletCategory'" class="surface detail-card" aria-labelledby="children-heading">
          <h2 id="children-heading" class="detail-section-title">Кошельки и активы</h2>
          <FinanceGrid>
            <FinanceTile v-for="wallet in children" :key="wallet.id" :name="wallet.name" :icon="wallet.icon" :color="wallet.color"
              :amount="amount(wallet)" :drag-key="entityKey(wallet)" :drop-state="dropState(entityKey(wallet))" @click="router.push(entityPath(wallet))" />
            <FinanceTile name="Добавить" add @click="addVisible = true" />
          </FinanceGrid>
          <details v-if="dragTargets.length" class="related-drag-targets">
            <summary>Другие элементы для перетаскивания</summary>
            <FinanceGrid>
              <FinanceTile v-for="item in dragTargets" :key="item.id" :name="item.name" :icon="item.icon" :color="item.color"
                :amount="amount(item)" :drag-key="entityKey(item)" :drop-state="dropState(entityKey(item))" @click="router.push(entityPath(item))" />
            </FinanceGrid>
          </details>
        </section>

        <section class="detail-stack" aria-labelledby="recent-heading">
          <div class="page-actions detail-history-heading">
            <h2 id="recent-heading" class="detail-section-title">Недавние операции</h2>
            <RouterLink class="button secondary small" :to="{ name: 'history', query: historyQuery }"><History :size="15" />История</RouterLink>
          </div>
          <TransactionList v-if="history.length" :transactions="history.slice(0, 5)" :masked="settings.hiddenAmounts" />
          <EmptyState v-else title="Операций пока нет" />
        </section>

        <button type="button" class="button secondary detail-delete" @click="confirm('remove')"><Trash2 :size="17" />Удалить</button>
      </div>

      <EntityEditor v-model:visible="editVisible" :entity-id="entity.id" :kind="entity.kind" />
      <EntityEditor v-if="entity.kind === 'walletCategory'" v-model:visible="addVisible" kind="wallet" :parent-id="entity.id" />
    </template>

    <TransactionDialog v-model:visible="operationVisible" :initial="operation" />
    <ConfirmDialog v-model:visible="confirmVisible" :title="confirmation === 'close' ? 'Закрыть обязательство?' : 'Удалить элемент?'"
      :message="confirmMessage" :confirm-label="confirmation === 'close' ? 'Закрыть' : 'Удалить'" :danger="confirmation === 'remove'" :busy="busy" @confirm="applyConfirmation">
      <p v-if="errorMessage" class="error-message" role="alert">{{ errorMessage }}</p>
    </ConfirmDialog>
    <Teleport to="body">
      <div v-if="activeDrag && dragIcon" class="drag-ghost" :style="{ left: `${activeDrag.point.x}px`, top: `${activeDrag.point.y}px` }" aria-hidden="true">
        <FinanceIcon :icon="dragIcon.icon" :color="dragIcon.color" :size="50" />
      </div>
    </Teleport>
  </div>
</template>

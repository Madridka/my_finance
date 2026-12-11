<script setup lang="ts">
import { Check, Ellipsis, Grip, Hand, Layers, Plus } from 'lucide-vue-next'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { calculateCapital, periodTotals, walletCategoryTotal } from '../entities/BalanceService'
import { useFinanceStore } from '../entities/financeStore'
import { entityKey, entityPath, financialDrop, isOperationSource, panelMonth as month, sectionDisplay } from '../features/dashboard/presentation'
import { useFinanceDrag } from '../features/dashboard/useFinanceDrag'
import EntityEditor from '../features/entities/EntityEditor.vue'
import TransactionDialog from '../features/transactions/TransactionDialog.vue'
import { formatMoney } from '../shared/lib/format'
import { SECTION_IDS } from '../shared/types/finance'
import type { EntityKind, FinanceEntity, OperationDraft, SectionId } from '../shared/types/finance'
import FinanceIcon from '../shared/ui/FinanceIcon.vue'
import BalanceSummary from '../widgets/BalanceSummary.vue'
import FinanceGrid from '../widgets/FinanceGrid.vue'
import FinanceSection from '../widgets/FinanceSection.vue'
import FinanceTile from '../widgets/FinanceTile.vue'
import MonthPicker from '../widgets/MonthPicker.vue'

type TileNode = { role: 'tile'; entity: FinanceEntity }
type SectionNode = { role: 'section'; id: SectionId }
type MoveNode = { role: 'move'; parentId?: string }
type DragNode = TileNode | SectionNode | MoveNode
type EntityDefaults = { name?: string; icon?: string; color?: string }

const store = useFinanceStore()
const route = useRoute()
const router = useRouter()
const menu = ref<HTMLDetailsElement>()
const editorVisible = ref(false)
const editor = ref<{ kind: EntityKind; parentId?: string; defaults?: EntityDefaults }>({ kind: 'wallet' })
const operationVisible = ref(false)
const operation = ref<Partial<OperationDraft>>({})
const errorMessage = ref('')
const updating = ref(false)
const keyboardSource = ref<string>()
const editing = computed(() => route.query.edit === 'layout')

const capital = computed(() => calculateCapital(store.wallets, store.liabilities, store.currencies))
const periods = computed(() => periodTotals(store.transactions, month.value))
const sections = computed<Record<SectionId, FinanceEntity[]>>(() => ({
  income: ordered(store.incomeCategories),
  wallets: ordered([...store.walletCategories, ...store.wallets.filter((wallet) => !wallet.parentId)]),
  expense: ordered(store.expenseCategories),
  liabilities: ordered(store.liabilities),
}))
const totals = computed<Record<SectionId, string>>(() => ({
  income: periods.value.income, wallets: capital.value.assets,
  expense: periods.value.expense, liabilities: capital.value.liabilities,
}))
const walletGroups = computed(() => ordered(store.walletCategories).map((group) => ({
  group, wallets: ordered(store.wallets.filter((wallet) => wallet.parentId === group.id)),
})))
const order = computed(() => store.settings.sectionOrder)
const nodes = computed(() => {
  const items = new Map<string, DragNode>()
  for (const id of SECTION_IDS) {
    items.set(`section:${id}`, { role: 'section', id })
    for (const entity of sections.value[id]) items.set(entityKey(entity), { role: 'tile', entity })
  }
  if (editing.value) {
    items.set('move:root', { role: 'move' })
    for (const { group, wallets } of walletGroups.value) {
      items.set(`move:${group.id}`, { role: 'move', parentId: group.id })
      for (const entity of wallets) items.set(entityKey(entity), { role: 'tile', entity })
    }
  }
  return items
})

function ordered<T extends FinanceEntity>(entities: readonly T[]): T[] {
  return [...entities].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'ru'))
}

function setEditing(value: boolean) {
  if (menu.value) menu.value.open = false
  const query = { ...route.query }
  if (value) query.edit = 'layout'
  else delete query.edit
  void router.replace({ query })
}

function create(kind: EntityKind, defaults?: EntityDefaults, parentId?: string) {
  if (menu.value) menu.value.open = false
  keyboardSource.value = undefined
  editor.value = { kind, defaults, parentId }
  editorVisible.value = true
}

function openOperation(draft: Partial<OperationDraft> = {}) {
  if (menu.value) menu.value.open = false
  operation.value = draft
  operationVisible.value = true
}

async function save(task: () => Promise<unknown>) {
  if (updating.value) return
  updating.value = true
  errorMessage.value = ''
  try { await task() }
  catch (error) { errorMessage.value = error instanceof Error ? error.message : 'Не удалось сохранить панель.' }
  finally { updating.value = false }
}

function toggleSection(id: SectionId) {
  const collapsed = store.settings.collapsedSections
  const next = collapsed.includes(id) ? collapsed.filter((section) => section !== id) : [...collapsed, id]
  void save(() => store.updateSettings({ collapsedSections: next }))
}

function displayAmount(entity: FinanceEntity): string {
  const hide = store.settings.hiddenAmounts
  if (entity.kind === 'walletCategory') return formatMoney(walletCategoryTotal(entity.id, store.wallets, store.currencies), undefined, hide)
  if (entity.kind === 'wallet' || entity.kind === 'liability') {
    const currency = store.currencies.find((item) => item.id === entity.currencyId)
    return formatMoney(entity.balance, currency, hide)
  }
  return formatMoney(periods.value.byCategory[entity.id] ?? '0', undefined, hide)
}

function moveAllowed(source: DragNode, target: DragNode): boolean {
  if (source.role === 'section') return target.role === 'section'
  if (source.role !== 'tile') return false
  const from = source.entity
  if (target.role === 'move') return from.kind === 'wallet' && from.parentId !== target.parentId
  if (target.role !== 'tile') return false
  const to = target.entity
  if (from.kind === 'wallet' && to.kind === 'wallet') return from.parentId === to.parentId
  if (from.kind === 'wallet' && to.kind === 'walletCategory') return !from.parentId
  if (from.kind === 'walletCategory' && to.kind === 'wallet') return !to.parentId
  return from.kind === to.kind
}

function validDrop(sourceKey: string, targetKey: string): boolean {
  if (sourceKey === targetKey || updating.value) return false
  const from = nodes.value.get(sourceKey)
  const to = nodes.value.get(targetKey)
  if (!from || !to) return false
  if (editing.value) return moveAllowed(from, to)
  if (from.role !== 'tile' || to.role !== 'tile') return false
  return !!financialDrop(from.entity, to.entity, store.wallets)
}

function canStart(key: string) {
  const node = nodes.value.get(key)
  if (!node || updating.value || editorVisible.value || operationVisible.value) return false
  if (editing.value) return node.role !== 'move'
  if (node.role !== 'tile') return false
  return isOperationSource(node.entity, store.wallets)
}

function applyDrop(sourceKey: string, targetKey: string) {
  if (!validDrop(sourceKey, targetKey)) return
  keyboardSource.value = undefined
  const from = nodes.value.get(sourceKey)
  const to = nodes.value.get(targetKey)
  if (!from || !to) return

  if (editing.value) {
    if (from.role === 'section' && to.role === 'section') {
      const next = [...order.value]
      const targetIndex = next.indexOf(to.id)
      next.splice(next.indexOf(from.id), 1)
      next.splice(targetIndex, 0, from.id)
      void save(() => store.updateSettings({ sectionOrder: next }))
    } else if (from.role === 'tile' && to.role === 'tile') {
      void save(() => store.reorder(from.entity, to.entity))
    } else if (from.role === 'tile' && to.role === 'move') {
      void save(() => store.moveWallet(from.entity.id, to.parentId))
    }
    return
  }

  if (from.role === 'tile' && to.role === 'tile') {
    const type = financialDrop(from.entity, to.entity, store.wallets)
    if (type) openOperation({ type, source: { id: from.entity.id, kind: from.entity.kind }, target: { id: to.entity.id, kind: to.entity.kind } })
  }
}

const drag = useFinanceDrag(canStart, validDrop, applyDrop)
const activeDrag = drag.active
const dragIcon = computed(() => {
  const node = activeDrag.value && nodes.value.get(activeDrag.value.key)
  if (node?.role === 'tile') return node.entity
  return node?.role === 'section' ? sectionDisplay[node.id] : undefined
})

watch(editing, () => { keyboardSource.value = undefined; drag.cancel() })
watch(activeDrag, (active) => { if (active) keyboardSource.value = undefined })

function dropState(key: string) {
  const source = activeDrag.value?.key ?? keyboardSource.value
  if (!source) return undefined
  if (source === key) return 'source'
  if (activeDrag.value?.target === key) return 'over'
  return validDrop(source, key) ? 'allowed' : 'blocked'
}

function chooseLayout(key: string) {
  if (keyboardSource.value === key) keyboardSource.value = undefined
  else if (keyboardSource.value && validDrop(keyboardSource.value, key)) applyDrop(keyboardSource.value, key)
  else if (canStart(key)) keyboardSource.value = key
}

function openEntity(entity: FinanceEntity) {
  if (editing.value) chooseLayout(entityKey(entity))
  else void router.push(entityPath(entity))
}
</script>

<template>
  <div @keydown.esc="keyboardSource = undefined">
    <header class="page-heading dashboard-heading">
      <h1>Панель</h1>
      <div class="page-actions">
        <MonthPicker v-model="month" />
        <button v-if="!editing" class="button primary new-operation" type="button" aria-label="Новая операция" @click="openOperation()">
          <Plus :size="18" aria-hidden="true" /><span>Операция</span>
        </button>
        <button v-else class="button primary" type="button" @click="setEditing(false)"><Check :size="17" />Готово</button>
        <details ref="menu" class="page-menu" @keydown.esc="menu && (menu.open = false)">
          <summary class="icon-button menu-trigger" aria-label="Действия панели"><Ellipsis :size="21" /></summary>
          <div class="page-popover surface">
            <button type="button" class="button small" @click="setEditing(!editing)"><Grip :size="16" />{{ editing ? 'Завершить настройку' : 'Изменить порядок' }}</button>
            <button type="button" class="button small" @click="create('walletCategory')"><Layers :size="16" />Новая группа кошельков</button>
          </div>
        </details>
      </div>
    </header>

    <BalanceSummary v-bind="capital" :hidden="store.settings.hiddenAmounts" />
    <p v-if="errorMessage" class="error-message app-alert" role="alert">{{ errorMessage }}</p>
    <div v-if="editing" class="dashboard-tip order-tip" role="status">
      <Grip :size="20" /><p>Перетащите плитки или разделы. Также можно выбрать элемент нажатием, затем нажать на подсвеченное место.</p>
    </div>

    <div class="section-grid">
      <FinanceSection v-for="id in order" :id="id" :key="id" :title="sectionDisplay[id].title" :subtitle="sectionDisplay[id].subtitle"
        :total="formatMoney(totals[id], undefined, store.settings.hiddenAmounts)" :icon="sectionDisplay[id].icon" :color="sectionDisplay[id].color"
        :collapsed="store.settings.collapsedSections.includes(id)" :editing="editing"
        :drop-state="editing && (activeDrag?.key.startsWith('section:') || keyboardSource?.startsWith('section:')) ? dropState(`section:${id}`) : undefined"
        @toggle="toggleSection(id)" @add="create(sectionDisplay[id].kind)" @grip="chooseLayout(`section:${id}`)">
        <FinanceGrid>
          <FinanceTile v-for="entity in sections[id]" :key="entityKey(entity)" :name="entity.name" :icon="entity.icon" :color="entity.color"
            :amount="displayAmount(entity)" :caption="entity.kind === 'liability' && entity.status === 'closed' ? 'Закрыто' : undefined"
            :description="`${entity.name}, ${entity.kind === 'liability' && entity.status === 'closed' ? 'закрыто, ' : ''}${displayAmount(entity)}`"
            :drag-key="entityKey(entity)" :drop-state="activeDrag?.key.startsWith('section:') || keyboardSource?.startsWith('section:') ? undefined : dropState(entityKey(entity))"
            @click="openEntity(entity)" />
          <template v-if="!sections[id].length && !editing">
            <FinanceTile v-for="suggestion in sectionDisplay[id].suggestions" :key="suggestion.name" v-bind="suggestion" suggested caption="Создать"
              :description="`Создать «${suggestion.name}»`" @click="create(sectionDisplay[id].kind, suggestion)" />
          </template>
          <FinanceTile name="Добавить" add :description="`Добавить в раздел «${sectionDisplay[id].title}»`" @click="create(sectionDisplay[id].kind)" />
        </FinanceGrid>
      </FinanceSection>
    </div>

    <section v-if="editing && walletGroups.length" class="surface detail-card layout-groups" aria-labelledby="wallet-layout-title">
      <div class="page-actions layout-groups-head">
        <h2 id="wallet-layout-title" class="detail-section-title">Вложенные кошельки</h2>
        <button class="button secondary small layout-target" type="button" data-finance-drop="move:root"
          :aria-disabled="!keyboardSource || !validDrop(keyboardSource, 'move:root')"
          :class="dropState('move:root') && `drop-${dropState('move:root')}`" @click="chooseLayout('move:root')">На основной уровень</button>
      </div>
      <div v-for="{ group, wallets } in walletGroups" :key="group.id" class="layout-group">
        <div class="page-actions layout-groups-head">
          <h3>{{ group.name }}</h3>
          <button class="button secondary small layout-target" type="button" :data-finance-drop="`move:${group.id}`"
            :aria-disabled="!keyboardSource || !validDrop(keyboardSource, `move:${group.id}`)"
            :class="dropState(`move:${group.id}`) && `drop-${dropState(`move:${group.id}`)}`" @click="chooseLayout(`move:${group.id}`)">Перенести в группу</button>
        </div>
        <FinanceGrid>
          <FinanceTile v-for="wallet in wallets" :key="wallet.id" :name="wallet.name" :icon="wallet.icon" :color="wallet.color"
            :amount="displayAmount(wallet)" :drag-key="entityKey(wallet)" :drop-state="dropState(entityKey(wallet))" @click="chooseLayout(entityKey(wallet))" />
          <FinanceTile name="Добавить" add :description="`Добавить кошелёк в «${group.name}»`" @click="create('wallet', undefined, group.id)" />
        </FinanceGrid>
      </div>
    </section>

    <aside v-if="!editing" class="dashboard-tip">
      <Hand :size="19" aria-hidden="true" />
      <p>Перетащите одну иконку на другую для операции. На телефоне сначала удерживайте иконку.</p>
      <button type="button" class="button small" @click="setEditing(true)">Настроить панель</button>
    </aside>

    <Teleport to="body">
      <div v-if="activeDrag && dragIcon" class="drag-ghost" :style="{ left: `${activeDrag.point.x}px`, top: `${activeDrag.point.y}px` }" aria-hidden="true">
        <FinanceIcon :icon="dragIcon.icon" :color="dragIcon.color" :size="50" />
      </div>
    </Teleport>
    <EntityEditor v-model:visible="editorVisible" :kind="editor.kind" :parent-id="editor.parentId" :defaults="editor.defaults" />
    <TransactionDialog v-model:visible="operationVisible" :initial="operation" />
  </div>
</template>

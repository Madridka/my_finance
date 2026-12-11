<script setup lang="ts">
import { computed, ref } from 'vue'
import { LayoutGrid, Pencil, Plus } from 'lucide-vue-next'
import { useFinanceStore } from '../../entities/financeStore'
import EntityEditor from '../entities/EntityEditor.vue'
import FinanceIcon from '../../shared/ui/FinanceIcon.vue'
import type { EntityKind, FinanceEntity } from '../../shared/types/finance'

const store = useFinanceStore()
const kind = ref<EntityKind>('income')
const entityId = ref<string>()
const editorVisible = ref(false)

const sections = computed(() => [
  { kind: 'income', label: 'Доходы', entities: store.incomeCategories },
  { kind: 'expense', label: 'Расходы', entities: store.expenseCategories },
  { kind: 'walletCategory', label: 'Группы кошельков', entities: store.walletCategories },
] satisfies { kind: EntityKind; label: string; entities: readonly FinanceEntity[] }[])

function openEditor(nextKind: EntityKind, id?: string) {
  kind.value = nextKind
  entityId.value = id
  editorVisible.value = true
}
</script>

<template>
  <section class="surface categories" aria-labelledby="categories-heading">
    <div class="category-heading"><span><LayoutGrid :size="19" /></span><h2 id="categories-heading">Категории</h2></div>

    <div v-for="section in sections" :key="section.kind" class="category-section">
      <div class="category-section-heading">
        <h3>{{ section.label }}</h3>
        <button class="button secondary small" type="button" :aria-label="`Добавить категорию в раздел «${section.label}»`" @click="openEditor(section.kind)"><Plus :size="15" /> Добавить</button>
      </div>
      <ul v-if="section.entities.length">
        <li v-for="entity in section.entities" :key="entity.id">
          <button type="button" class="category-item" @click="openEditor(section.kind, entity.id)">
            <FinanceIcon :icon="entity.icon" :color="entity.color" :size="24" />
            <span>{{ entity.name }}</span><Pencil :size="13" class="item-pencil" />
          </button>
        </li>
      </ul>
    </div>

    <EntityEditor v-model:visible="editorVisible" :kind="kind" :entity-id="entityId" />
  </section>
</template>

<style scoped>
.categories { display: grid; align-content: start; gap: 12px; padding: 18px; }
.category-heading, .category-section-heading { display: flex; align-items: center; gap: 10px; }
.category-heading h2 { margin: 0; font-size: 15px; font-weight: 740; }
.category-heading > span { display: grid; place-items: center; width: 35px; height: 35px; border-radius: 10px; color: var(--accent); background: var(--accent-soft); }
.category-section { padding-top: 11px; border-top: 1px solid var(--line); }
.category-section-heading { justify-content: space-between; flex-wrap: wrap; }
.category-section-heading h3 { margin: 0; font-size: 13px; font-weight: 650; }
.category-section ul { display: flex; flex-wrap: wrap; gap: 6px; list-style: none; margin: 8px 0 0; padding: 0; }
.category-section li { min-width: 0; max-width: 100%; }
.category-item { display: flex; align-items: center; gap: 6px; max-width: 100%; padding: 4px 7px 4px 4px; border: 1px solid var(--line); border-radius: 30px; color: var(--ink); background: var(--surface); font: inherit; font-size: 12px; cursor: pointer; }
.category-item span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.category-item svg { flex-shrink: 0; }
.category-item:hover { background: var(--accent-soft); }
.item-pencil { color: var(--muted); }
</style>

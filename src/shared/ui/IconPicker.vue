<script setup lang="ts">
import { computed, ref } from 'vue'
import { Search } from 'lucide-vue-next'
import { iconCatalog } from './icons'

const model = defineModel<string>({ required: true })
const query = ref('')
const icons = computed(() => {
  const search = query.value.trim().toLocaleLowerCase('ru').replace(/ё/g, 'е')
  if (!search) return iconCatalog
  return iconCatalog.filter(({ key, label }) => `${key} ${label}`.toLocaleLowerCase('ru').replace(/ё/g, 'е').includes(search))
})
</script>

<template>
  <fieldset class="picker">
    <legend>Пиктограмма</legend>
    <label class="picker-search">
      <Search :size="16" aria-hidden="true" />
      <input v-model="query" class="form-control" type="search" placeholder="Найти пиктограмму" aria-label="Найти пиктограмму">
    </label>
    <div v-if="icons.length" class="picker-grid">
      <button v-for="item in icons" :key="item.key" type="button" :title="item.label"
        :aria-label="item.label" :aria-pressed="model === item.key" @click="model = item.key">
        <component :is="item.component" :size="19" aria-hidden="true" />
      </button>
    </div>
    <p v-else class="picker-empty">По вашему запросу ничего не найдено</p>
  </fieldset>
</template>

<style scoped>
.picker { display: grid; gap: .55rem; margin: 0; padding: 0; border: 0; min-width: 0; }
.picker legend { font-size: .83rem; font-weight: 650; margin-bottom: .35rem; padding: 0; }
.picker-search { display: flex; align-items: center; position: relative; color: var(--muted, #686879); }
.picker-search svg { position: absolute; left: .7rem; }
.picker-search .form-control { width: 100%; padding-inline-start: 2rem; }
.picker-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(36px, 1fr)); gap: .3rem; max-height: 126px; overflow-y: auto; padding: 2px; }
.picker-grid button {
  display: grid;
  min-width: 0;
  height: 36px;
  place-items: center;
  border: 1px solid var(--line, #e5e5ea);
  border-radius: .55rem;
  color: var(--muted, #686879);
  cursor: pointer;
  background: #fff;
}
.picker-grid button[aria-pressed="true"], .picker-grid button:hover { color: #0e66b4; background: #e9f4ff; border-color: #9dcfff; }
.picker-empty { margin: 0; color: var(--muted, #686879); font-size: .85rem; }
</style>

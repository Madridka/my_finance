<script setup lang="ts">
import { Plus, Trash2 } from 'lucide-vue-next'
import { newId } from '../lib/ids'
import type { CustomField } from '../types/finance'

const model = defineModel<CustomField[]>({ required: true })
const types: ReadonlyArray<{ value: CustomField['type']; label: string }> = [
  { value: 'text', label: 'Текст' },
  { value: 'textarea', label: 'Многострочный текст' },
  { value: 'number', label: 'Число' },
  { value: 'date', label: 'Дата' },
  { value: 'percent', label: 'Процент' },
  { value: 'url', label: 'Ссылка' },
  { value: 'boolean', label: 'Да / нет' },
]

function update(id: string, patch: Partial<CustomField>) {
  model.value = model.value.map((field) => field.id === id ? { ...field, ...patch } : field)
}

function changeType(id: string, event: Event) {
  const type = (event.target as HTMLSelectElement).value as CustomField['type']
  update(id, { type, value: type === 'boolean' ? false : '' })
}

function updateText(id: string, event: Event) {
  update(id, { value: (event.target as HTMLInputElement | HTMLTextAreaElement).value })
}

function addField() {
  model.value = [...model.value, { id: newId(), name: '', type: 'text', value: '' }]
}

function removeField(id: string) {
  model.value = model.value.filter((field) => field.id !== id)
}
</script>

<template>
  <fieldset class="custom-fields">
    <legend>Дополнительные поля</legend>
    <div v-for="field in model" :key="field.id" class="custom-fields__item">
      <div class="custom-fields__heading">
        <label class="field">
          <span>Название поля</span>
          <input :value="field.name" required maxlength="80"
            @input="update(field.id, { name: ($event.target as HTMLInputElement).value })">
        </label>
        <button type="button" class="icon-button" aria-label="Удалить поле" title="Удалить поле" @click="removeField(field.id)">
          <Trash2 :size="17" aria-hidden="true" />
        </button>
      </div>
      <div class="form-grid">
        <label class="field">
          <span>Тип поля</span>
          <select :value="field.type" @change="changeType(field.id, $event)">
            <option v-for="type in types" :key="type.value" :value="type.value">{{ type.label }}</option>
          </select>
        </label>
        <label v-if="field.type === 'boolean'" class="field field-checkbox">
          <span>Значение</span>
          <span class="custom-fields__checkbox">
            <input type="checkbox" :checked="field.value === true"
              @change="update(field.id, { value: ($event.target as HTMLInputElement).checked })">
            {{ field.value ? 'Да' : 'Нет' }}
          </span>
        </label>
        <label v-else class="field">
          <span>Значение</span>
          <textarea v-if="field.type === 'textarea'" :value="String(field.value)" rows="2" maxlength="2000"
            @input="updateText(field.id, $event)" />
          <input v-else-if="field.type === 'number' || field.type === 'percent'" :value="String(field.value)"
            type="text" inputmode="decimal" pattern="-?[0-9]+([.,][0-9]+)?"
            @input="updateText(field.id, $event)">
          <input v-else :type="field.type" :value="String(field.value)" maxlength="500" @input="updateText(field.id, $event)">
        </label>
      </div>
    </div>
    <button type="button" class="button secondary small custom-fields__add" @click="addField">
      <Plus :size="16" aria-hidden="true" /> Добавить поле
    </button>
  </fieldset>
</template>

<style scoped>
.custom-fields { display: grid; gap: .65rem; margin: 0; padding: 0; border: 0; min-width: 0; }
.custom-fields legend { font-size: .83rem; font-weight: 650; margin-bottom: .35rem; padding: 0; }
.custom-fields__item { padding: .7rem; border: 1px solid var(--line, #e5e5ea); border-radius: .75rem; display: grid; gap: .6rem; }
.custom-fields__heading { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: .35rem; align-items: end; }
.custom-fields__add { justify-self: start; }
.custom-fields__checkbox { display: flex; align-items: center; gap: .5rem; min-height: 2.5rem; }
.custom-fields__checkbox input { width: 1rem; height: 1rem; accent-color: var(--accent, #1688f5); }
</style>

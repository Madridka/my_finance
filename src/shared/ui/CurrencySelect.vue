<script setup lang="ts">
const model = defineModel<string>({ required: true })
withDefaults(defineProps<{
  currencies: readonly { id: string; code: string; name: string }[]
  label?: string
  disabled?: boolean
}>(), { label: 'Валюта', disabled: false })
</script>

<template>
  <label class="field">
    <span>{{ label }}</span>
    <select v-model="model" :disabled="disabled" required>
      <option v-for="currency in currencies" :key="currency.id" :value="currency.id">
        {{ currency.code }} · {{ currency.name }}
      </option>
    </select>
  </label>
</template>

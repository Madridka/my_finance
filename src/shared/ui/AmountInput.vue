<script setup lang="ts">
const model = defineModel<string>({ required: true })
withDefaults(defineProps<{
  label?: string
  currency?: string
  error?: string
  required?: boolean
  disabled?: boolean
}>(), { label: 'Сумма', currency: '', error: '', required: true, disabled: false })
</script>

<template>
  <label class="field amount-field">
    <span>{{ label }}</span>
    <span class="amount-field__control">
      <input v-model="model" class="form-control" type="text" inputmode="decimal" autocomplete="off" placeholder="0"
        :aria-invalid="Boolean(error)" :required="required" :disabled="disabled">
      <span v-if="currency" class="amount-field__currency">{{ currency }}</span>
    </span>
    <span v-if="error" class="field-error" role="alert">{{ error }}</span>
  </label>
</template>

<style scoped>
.amount-field__control { display: flex; position: relative; }
.amount-field__control input { width: 100%; font-variant-numeric: tabular-nums; }
.amount-field__control:has(.amount-field__currency) .form-control { padding-inline-end: 4.2rem; }
.amount-field__currency {
  position: absolute;
  right: .75rem;
  align-self: center;
  max-width: 3.2rem;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--muted, #686879);
  pointer-events: none;
}
.field-error { color: var(--danger, #b93042); font-size: .82rem; }
</style>

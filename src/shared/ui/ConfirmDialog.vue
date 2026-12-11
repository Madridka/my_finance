<script setup lang="ts">
import Dialog from 'primevue/dialog'
import { dialogPt } from './modal'

const visible = defineModel<boolean>('visible', { required: true })
const props = withDefaults(defineProps<{
  title: string
  message: string
  confirmLabel?: string
  danger?: boolean
  busy?: boolean
}>(), { confirmLabel: 'Подтвердить', danger: false, busy: false })
const emit = defineEmits<{ confirm: [] }>()

function updateVisible(value: boolean) {
  if (!props.busy) visible.value = value
}
</script>

<template>
  <Dialog :visible="visible" :header="title" :pt="dialogPt" modal block-scroll :draggable="false" :closable="!busy" :close-on-escape="!busy"
    :style="{ width: 'min(28rem, calc(100vw - 2rem))' }" @update:visible="updateVisible">
    <p class="confirm-message">{{ message }}</p>
    <slot />
    <template #footer>
      <button type="button" class="button secondary" :disabled="busy" autofocus @click="visible = false">Отмена</button>
      <button type="button" class="button" :class="danger ? 'danger' : 'primary'" :disabled="busy" @click="emit('confirm')">
        {{ confirmLabel }}
      </button>
    </template>
  </Dialog>
</template>

<style scoped>
.confirm-message { margin: 0; overflow-wrap: anywhere; }
</style>

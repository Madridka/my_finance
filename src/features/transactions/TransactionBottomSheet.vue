<script setup lang="ts">
import Dialog from 'primevue/dialog'
import { dialogPt } from '../../shared/ui/modal'

const visible = defineModel<boolean>('visible', { required: true })
const props = defineProps<{ title: string; busy: boolean }>()
const sheetPt = { ...dialogPt, root: { class: 'finance-modal finance-modal--sheet' } }

function updateVisible(value: boolean) {
  if (!props.busy) visible.value = value
}
</script>

<template>
  <Dialog :visible="visible" :header="title" :pt="sheetPt" modal block-scroll :draggable="false"
    :closable="!busy" :close-on-escape="!busy" @update:visible="updateVisible">
    <slot />
  </Dialog>
</template>

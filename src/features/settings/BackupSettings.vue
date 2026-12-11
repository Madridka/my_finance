<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from 'vue'
import { Download, FileText, HardDrive, Trash2, Upload } from 'lucide-vue-next'
import { format } from 'date-fns'
import { useFinanceStore } from '../../entities/financeStore'
import { parseBackup } from '../../entities/ImportExportService'
import type { FinanceBackup } from '../../shared/types/finance'
import ConfirmDialog from '../../shared/ui/ConfirmDialog.vue'

const store = useFinanceStore()
const picker = ref<HTMLInputElement | null>(null)
const pendingImport = shallowRef<FinanceBackup | null>(null)
const filename = ref('')
const confirming = ref<'import' | 'clear'>('import')
const confirmVisible = ref(false)
const busy = ref(false)
const hasPreviousBackup = ref(false)
const status = ref('')
const error = ref('')

onMounted(async () => {
  try { hasPreviousBackup.value = await store.hasPreviousBackup() }
  catch { error.value = 'Не удалось прочитать список резервных копий.' }
})

const importCounts = computed(() => {
  const data = pendingImport.value
  if (!data) return []
  return [
    { name: 'Категории', count: data.incomeCategories.length + data.expenseCategories.length + data.walletCategories.length },
    { name: 'Кошельки и активы', count: data.wallets.length },
    { name: 'Обязательства', count: data.liabilities.length },
    { name: 'Валюты', count: data.currencies.length },
    { name: 'Операции', count: data.transactions.length },
  ]
})

function download(data: FinanceBackup, prefix: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${prefix}-${format(new Date(), 'yyyy-MM-dd_HH-mm-ss')}.json`
  document.body.append(link)
  link.click()
  link.remove()
  globalThis.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function run(action: () => Promise<void>, success: string) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  status.value = ''
  try {
    await action()
    status.value = success
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : 'Не удалось выполнить действие.'
  } finally {
    busy.value = false
    confirmVisible.value = false
  }
}

async function exportBackup() {
  await run(async () => download(await store.exportData(), 'moi-finansy'), 'Резервная копия готова к скачиванию.')
}

async function exportPrevious() {
  await run(async () => {
    const backup = await store.exportPreviousBackup()
    if (!backup) {
      hasPreviousBackup.value = false
      throw new Error('Копия до импорта отсутствует.')
    }
    download(backup, 'moi-finansy-before-import')
  }, 'Копия до импорта готова к скачиванию.')
}

async function readFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  pendingImport.value = null
  await run(async () => {
    pendingImport.value = parseBackup(await file.text())
    filename.value = file.name
  }, '')
}

function openConfirmation(action: 'import' | 'clear') {
  confirming.value = action
  confirmVisible.value = true
}

async function confirmAction() {
  if (confirming.value === 'clear') {
    await run(async () => {
      await store.clearData()
      pendingImport.value = null
      hasPreviousBackup.value = false
    }, 'Данные удалены.')
    return
  }

  const incoming = pendingImport.value
  if (!incoming) return
  await run(async () => {
    await store.importData(incoming)
    hasPreviousBackup.value = true
    pendingImport.value = null
  }, 'Данные восстановлены. Копию до импорта можно скачать.')
}
</script>

<template>
  <section class="surface backup" aria-labelledby="data-settings-heading">
    <div class="settings-card-heading">
      <span class="backup-icon"><HardDrive :size="19" /></span>
      <h2 id="data-settings-heading">Резервные копии</h2>
    </div>
    <p class="muted backup-note">Браузер может удалить локальную базу при очистке данных сайта. Сохраните копию, чтобы потом восстановить записи.</p>

    <div class="backup-actions">
      <button class="button secondary" type="button" :disabled="busy" @click="exportBackup"><Download :size="17" /> Экспорт JSON</button>
      <button class="button secondary" type="button" :disabled="busy" @click="picker?.click()"><Upload :size="17" /> Импорт JSON</button>
      <button v-if="hasPreviousBackup" class="button secondary" type="button" :disabled="busy" @click="exportPrevious"><Download :size="17" /> Копия до импорта</button>
      <input ref="picker" type="file" accept=".json,application/json" hidden @change="readFile" />
    </div>

    <div v-if="pendingImport" class="backup-preview">
      <h3><FileText :size="17" /> {{ filename }}</h3>
      <dl>
        <div v-for="item in importCounts" :key="item.name"><dt>{{ item.name }}</dt><dd>{{ item.count }}</dd></div>
      </dl>
      <p>Импорт заменит текущие данные и сохранит предыдущую базу. Эту копию можно будет скачать.</p>
      <div class="backup-actions">
        <button class="button secondary" type="button" :disabled="busy" @click="pendingImport = null">Отмена</button>
        <button class="button primary" type="button" :disabled="busy" @click="openConfirmation('import')">Заменить данные</button>
      </div>
    </div>

    <p v-if="error" class="error-message" role="alert">{{ error }}</p>
    <p v-if="status" class="backup-status" role="status">{{ status }}</p>

    <div class="erase-row">
      <div><h3>Удаление данных</h3><p class="muted">Удаляет все записи и сбрасывает настройки.</p></div>
      <button class="button danger" type="button" :disabled="busy" @click="openConfirmation('clear')"><Trash2 :size="16" /> Удалить всё</button>
    </div>

    <ConfirmDialog v-model:visible="confirmVisible" :title="confirming === 'clear' ? 'Удалить все данные?' : 'Заменить текущие данные?'"
      :message="confirming === 'clear' ? 'Все кошельки, категории, обязательства и операции будут удалены из этой базы.' : 'Записи из выбранного файла заменят данные этого профиля. Перед импортом будет создана резервная копия.'"
      :confirm-label="confirming === 'clear' ? 'Удалить всё' : 'Импортировать'" :danger="confirming === 'clear'" :busy="busy" @confirm="confirmAction" />
  </section>
</template>

<style scoped>
.backup { display: grid; gap: 13px; padding: 18px; }
.settings-card-heading { display: flex; align-items: center; gap: 10px; }
.settings-card-heading h2, .erase-row h3 { margin: 0; font-size: 15px; font-weight: 740; }
.backup-icon { display: grid; place-items: center; width: 35px; height: 35px; border-radius: 10px; color: var(--accent); background: var(--accent-soft); }
.backup-note, .erase-row p { margin: 0; font-size: 13px; line-height: 1.5; }
.backup-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.backup-preview { padding: 13px; border: 1px solid var(--line); border-radius: 12px; }
.backup-preview h3 { display: flex; align-items: center; gap: 7px; margin: 0; font-size: 14px; font-weight: 650; overflow-wrap: anywhere; }
.backup-preview h3 svg { flex: 0 0 auto; }
.backup-preview dl { display: grid; gap: 4px; margin: 11px 0; }
.backup-preview dl div { display: flex; justify-content: space-between; gap: 10px; font-size: 13px; }
.backup-preview dd { margin: 0; font-weight: 650; }
.backup-preview p { margin: 0 0 9px; color: var(--muted); font-size: 13px; }
.backup-status { margin: 0; color: #16794c; font-size: 14px; }
.erase-row { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px; padding-top: 13px; border-top: 1px solid var(--line); }
.erase-row h3 { margin-bottom: 3px; }
</style>

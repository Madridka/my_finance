<script setup lang="ts">
import { ref } from 'vue'
import { ChevronRight, Eye, EyeOff, LayoutTemplate, ListOrdered } from 'lucide-vue-next'
import { useFinanceStore } from '../entities/financeStore'
import BackupSettings from '../features/settings/BackupSettings.vue'
import CategorySettings from '../features/settings/CategorySettings.vue'
import CurrencySettings from '../features/settings/CurrencySettings.vue'

const store = useFinanceStore()
const preferenceBusy = ref(false)
const preferenceError = ref('')

async function toggleAmounts() {
  if (preferenceBusy.value) return
  preferenceBusy.value = true
  preferenceError.value = ''
  try {
    await store.updateSettings({ hiddenAmounts: !store.settings.hiddenAmounts })
  } catch (reason) {
    preferenceError.value = reason instanceof Error ? reason.message : 'Не удалось сохранить настройку.'
  } finally {
    preferenceBusy.value = false
  }
}
</script>

<template>
  <div class="settings-page">
    <header class="settings-heading">
      <h1>Настройки</h1>
      <p>Локальный профиль</p>
    </header>

    <div class="settings-columns">
      <div class="settings-column">
        <section class="surface display-settings" aria-labelledby="display-settings-heading">
          <div class="display-heading">
            <span class="display-heading-icon"><LayoutTemplate :size="19" /></span>
            <h2 id="display-settings-heading">Отображение</h2>
          </div>
          <button class="preference" type="button" role="switch" :aria-checked="store.settings.hiddenAmounts" :disabled="preferenceBusy" @click="toggleAmounts">
            <component :is="store.settings.hiddenAmounts ? EyeOff : Eye" :size="19" />
            <span>Скрыть денежные суммы</span>
            <span class="switch" :class="{ on: store.settings.hiddenAmounts }" aria-hidden="true"></span>
          </button>
          <RouterLink class="preference" :to="{ path: '/', query: { edit: 'layout' } }">
            <ListOrdered :size="19" /><span>Изменить порядок панели</span><ChevronRight :size="16" />
          </RouterLink>
          <p v-if="preferenceError" class="error-message" role="alert">{{ preferenceError }}</p>
        </section>
        <CategorySettings />
      </div>

      <div class="settings-column">
        <CurrencySettings />
        <BackupSettings />
      </div>
    </div>
  </div>
</template>

<style scoped>
.settings-page { display: grid; gap: 18px; min-width: 0; }
.settings-heading h1 { margin: 0; font-size: clamp(26px, 5vw, 34px); font-weight: 760; letter-spacing: -.035em; line-height: 1.15; }
.settings-heading p { margin: 6px 0 0; font-size: 14px; color: var(--muted); }
.settings-columns, .settings-column { display: grid; gap: 14px; min-width: 0; align-content: start; }
.display-settings { display: grid; align-content: start; gap: 5px; padding: 18px; }
.display-heading { display: flex; align-items: center; gap: 10px; margin-bottom: 5px; }
.display-heading-icon { display: grid; place-items: center; width: 35px; height: 35px; border-radius: 10px; color: var(--accent); background: var(--accent-soft); }
.display-heading h2 { margin: 0; font-size: 15px; font-weight: 740; }
.preference { display: grid; grid-template-columns: 19px minmax(0, 1fr) auto; align-items: center; gap: 10px; width: 100%; padding: 10px 0; color: var(--ink); background: transparent; border: 0; text-align: left; text-decoration: none; font: inherit; font-size: 14px; cursor: pointer; }
.preference + .preference { border-top: 1px solid var(--line); }
.preference svg { color: var(--muted); }
.switch { display: flex; align-items: center; width: 35px; height: 20px; padding: 3px; border-radius: 20px; background: #d3d5e0; }
.switch::after { content: ''; width: 14px; height: 14px; border-radius: 50%; background: #fff; }
.switch.on { justify-content: flex-end; background: var(--accent); }
@media (min-width: 920px) { .settings-columns { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>

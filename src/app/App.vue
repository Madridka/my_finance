<script setup lang="ts">
import { Eye, EyeOff, Settings2, Wallet } from 'lucide-vue-next'
import { onMounted, ref } from 'vue'
import { RouterLink, RouterView } from 'vue-router'
import { useFinanceStore } from '../entities/financeStore'
import BottomNavigation from '../widgets/BottomNavigation.vue'
import EmptyState from '../widgets/EmptyState.vue'

const store = useFinanceStore()
const actionError = ref('')
const privacyBusy = ref(false)
const content = ref<HTMLElement>()

onMounted(() => {
  void store.initialize().catch(() => undefined)
})

async function togglePrivacy() {
  privacyBusy.value = true
  actionError.value = ''
  try {
    await store.updateSettings({ hiddenAmounts: !store.settings.hiddenAmounts })
  } catch (error) {
    actionError.value = error instanceof Error ? error.message : 'Не удалось сохранить настройку.'
  } finally {
    privacyBusy.value = false
  }
}
</script>

<template>
  <div class="app-shell">
    <a class="skip-link" href="#main-content" @click.prevent="content?.focus()">К содержанию</a>
    <header class="topbar">
      <div class="topbar-inner">
        <RouterLink class="brand" :to="{ name: 'dashboard' }" aria-label="Мои финансы, панель">
          <span class="brand-icon"
            ><Wallet :size="21" :stroke-width="2.2" aria-hidden="true"
          /></span>
          <span>Мои финансы</span>
        </RouterLink>
        <BottomNavigation class="desktop-navigation" />
        <div class="topbar-actions">
          <button
            v-if="store.ready"
            class="icon-button privacy-button"
            type="button"
            :aria-pressed="store.settings.hiddenAmounts"
            :aria-label="store.settings.hiddenAmounts ? 'Показать суммы' : 'Скрыть суммы'"
            :title="store.settings.hiddenAmounts ? 'Показать суммы' : 'Скрыть суммы'"
            :disabled="privacyBusy"
            @click="togglePrivacy"
          >
            <component
              :is="store.settings.hiddenAmounts ? EyeOff : Eye"
              :size="19"
              aria-hidden="true"
            />
          </button>
          <RouterLink
            class="icon-button profile-button"
            :to="{ name: 'settings' }"
            aria-label="Настройки"
            title="Настройки"
          >
            <Settings2 :size="19" aria-hidden="true" />
          </RouterLink>
        </div>
      </div>
    </header>
    <main id="main-content" ref="content" class="app-main" tabindex="-1">
      <p v-if="actionError" class="error-message app-alert" role="alert">{{ actionError }}</p>
      <p v-if="store.ready && store.error" class="error-message app-alert" role="alert">
        {{ store.error }}
      </p>
      <RouterView v-if="store.ready" />
      <EmptyState
        v-else-if="store.error"
        title="Не удалось открыть хранилище"
        :description="store.error"
      >
        <button
          class="button secondary"
          type="button"
          @click="store.initialize().catch(() => undefined)"
        >
          Повторить
        </button>
      </EmptyState>
      <div v-else class="app-loading surface" role="status">Открываем локальное хранилище…</div>
    </main>
    <BottomNavigation class="mobile-navigation" />
  </div>
</template>

import { liveQuery } from 'dexie'
import { defineStore } from 'pinia'
import { computed, onScopeDispose, ref } from 'vue'
import { financeDb, readFinanceData, SETTINGS_ID } from '../shared/db/financeDb'
import {
  RUB_ID, type CurrencyInput, type EntityInput, type EntityRef, type FinanceBackup,
  type FinanceSettings, type OperationDraft,
} from '../shared/types/finance'
import * as CurrencyService from './CurrencyService'
import * as EntityService from './EntityService'
import * as ImportExportService from './ImportExportService'
import * as TransactionService from './TransactionService'

export const useFinanceStore = defineStore('finance', () => {
  const data = ref(ImportExportService.emptyData())
  const ready = ref(false)
  const error = ref('')
  let initialization: Promise<void> | undefined
  let subscription: { unsubscribe: () => void } | undefined
  let refreshRevision = 0

  function reportError(reason: unknown): void {
    error.value = reason instanceof Error ? reason.message : 'Не удалось прочитать локальные данные.'
  }

  function read() {
    return readFinanceData(financeDb, ImportExportService.defaultSettings())
  }

  async function refresh(): Promise<void> {
    const revision = ++refreshRevision
    const latest = await read()
    if (revision === refreshRevision) {
      data.value = latest
      error.value = ''
    }
  }

  async function setUp(): Promise<void> {
    await financeDb.transaction('rw', [financeDb.currencies, financeDb.settings], async () => {
      const [currency, settings] = await Promise.all([financeDb.currencies.get(RUB_ID), financeDb.settings.get(SETTINGS_ID)])
      if (!currency) await financeDb.currencies.add(CurrencyService.rubCurrency())
      if (!settings) await financeDb.settings.add({ ...ImportExportService.defaultSettings(), id: SETTINGS_ID })
    })
    await refresh()
    subscription = liveQuery(async () => {
      const revision = refreshRevision
      return { revision, latest: await read() }
    }).subscribe({
      next: ({ revision, latest }) => {
        if (revision === refreshRevision) {
          data.value = latest
          error.value = ''
        }
      },
      error: reportError,
    })
    error.value = ''
    ready.value = true
  }

  function initialize(): Promise<void> {
    if (ready.value) return Promise.resolve()
    if (!initialization) {
      initialization = setUp().catch(reason => {
        reportError(reason)
        throw reason
      }).finally(() => { initialization = undefined })
    }
    return initialization
  }

  onScopeDispose(() => subscription?.unsubscribe())

  async function mutate<T>(write: () => Promise<T>): Promise<T> {
    await initialize()
    const result = await write()
    await refresh().catch(reportError)
    return result
  }

  function updateSettings(partial: Partial<FinanceSettings>): Promise<void> {
    return mutate(() => financeDb.transaction('rw', financeDb.settings, async () => {
      const current = await financeDb.settings.get(SETTINGS_ID)
      const updated = ImportExportService.validateSettings({ ...ImportExportService.defaultSettings(), ...current, ...partial })
      await financeDb.settings.put({ ...updated, id: SETTINGS_ID })
    }))
  }

  return {
    incomeCategories: computed(() => data.value.incomeCategories),
    expenseCategories: computed(() => data.value.expenseCategories),
    walletCategories: computed(() => data.value.walletCategories),
    wallets: computed(() => data.value.wallets),
    liabilities: computed(() => data.value.liabilities),
    currencies: computed(() => data.value.currencies),
    transactions: computed(() => data.value.transactions),
    settings: computed(() => data.value.settings),
    ready, error, initialize, updateSettings,
    saveEntity: (input: EntityInput) => mutate(() => EntityService.saveEntity(financeDb, input)),
    removeEntity: (entity: EntityRef) => mutate(() => EntityService.removeEntity(financeDb, entity)),
    closeLiability: (id: string) => mutate(() => EntityService.closeLiability(financeDb, id)),
    moveWallet: (id: string, parentId?: string) => mutate(() => EntityService.moveWallet(financeDb, id, parentId)),
    reorder: (source: EntityRef, target: EntityRef) => mutate(() => EntityService.reorder(financeDb, source, target)),
    saveCurrency: (input: CurrencyInput) => mutate(() => CurrencyService.saveCurrency(financeDb, input)),
    removeCurrency: (id: string) => mutate(() => CurrencyService.removeCurrency(financeDb, id)),
    previewOperation: (draft: OperationDraft) => TransactionService.previewOperation(draft, data.value),
    commitOperation: (draft: OperationDraft) => mutate(() => TransactionService.commitOperation(financeDb, draft)),
    exportData: async () => { await initialize(); return ImportExportService.exportData(financeDb) },
    hasPreviousBackup: async () => { await initialize(); return ImportExportService.hasPreviousBackup(financeDb) },
    exportPreviousBackup: async () => { await initialize(); return ImportExportService.exportPreviousBackup(financeDb) },
    importData: (backup: FinanceBackup) => mutate(() => ImportExportService.importData(financeDb, backup)),
    clearData: () => mutate(() => ImportExportService.clearData(financeDb)),
  }
})

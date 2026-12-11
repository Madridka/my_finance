import Dexie, { type Table } from 'dexie'
import type {
  Currency, ExpenseCategory, FinanceBackup, FinanceData, FinanceSettings, IncomeCategory,
  Liability, Transaction, Wallet, WalletCategory,
} from '../types/finance'

interface SettingsRecord extends FinanceSettings { id: string }
interface BackupRecord { id: string; data: FinanceBackup }

export const SETTINGS_ID = '00000000-0000-4000-8000-000000000002'
export const IMPORT_BACKUP_ID = '00000000-0000-4000-8000-000000000003'

export class FinanceDb extends Dexie {
  incomeCategories!: Table<IncomeCategory, string>
  expenseCategories!: Table<ExpenseCategory, string>
  walletCategories!: Table<WalletCategory, string>
  wallets!: Table<Wallet, string>
  liabilities!: Table<Liability, string>
  currencies!: Table<Currency, string>
  transactions!: Table<Transaction, string>
  settings!: Table<SettingsRecord, string>

  get backupRecords(): Table<BackupRecord, string> {
    return this.table<BackupRecord, string>('settings')
  }

  constructor(name = 'moi-finansy:local') {
    super(name)
    this.version(1).stores({
      incomeCategories: 'id,order',
      expenseCategories: 'id,order',
      walletCategories: 'id,order',
      wallets: 'id,parentId,currencyId,order',
      liabilities: 'id,currencyId,status,order',
      currencies: 'id,&code',
      transactions: 'id,type,date,source.id,target.id',
      settings: 'id',
    })
  }
}

export const financeDb = new FinanceDb()

export async function readFinanceData(db: FinanceDb, defaults: FinanceSettings): Promise<FinanceData> {
  return db.transaction('r', db.tables, async () => {
    const [incomeCategories, expenseCategories, walletCategories, wallets, liabilities, currencies, transactions, record] = await Promise.all([
      db.incomeCategories.toArray(), db.expenseCategories.toArray(), db.walletCategories.toArray(), db.wallets.toArray(),
      db.liabilities.toArray(), db.currencies.toArray(), db.transactions.toArray(), db.settings.get(SETTINGS_ID),
    ])

    const settings = record ? {
      hiddenAmounts: record.hiddenAmounts,
      collapsedSections: record.collapsedSections,
      sectionOrder: record.sectionOrder,
    } : defaults
    return { incomeCategories, expenseCategories, walletCategories, wallets, liabilities, currencies, transactions, settings }
  })
}

export const RUB_ID = '00000000-0000-4000-8000-000000000001'
export const SECTION_IDS = ['income', 'wallets', 'expense', 'liabilities'] as const

export type SectionId = (typeof SECTION_IDS)[number]
export type EntityKind = 'income' | 'expense' | 'wallet' | 'walletCategory' | 'liability'
export interface EntityRef { kind: EntityKind; id: string }

export interface EntityBase {
  id: string
  name: string
  icon: string
  color: string
  comment: string
  order: number
  createdAt: string
  updatedAt: string
}

export interface CustomField {
  id: string
  name: string
  type: 'text' | 'textarea' | 'number' | 'date' | 'percent' | 'url' | 'boolean'
  value: string | boolean
}

export type IncomeCategory = EntityBase & { kind: 'income' }
export type ExpenseCategory = EntityBase & { kind: 'expense' }
export type WalletCategory = EntityBase & { kind: 'walletCategory' }

interface Account extends EntityBase {
  balance: string
  currencyId: string
  customFields: CustomField[]
}

export interface Wallet extends Account {
  kind: 'wallet'
  parentId?: string
}

export interface Liability extends Account {
  kind: 'liability'
  status: 'active' | 'closed'
  initialAmount?: string
}

export type FinanceEntity = IncomeCategory | ExpenseCategory | Wallet | WalletCategory | Liability
export type Entity = FinanceEntity

export interface EntityInput {
  kind: EntityKind
  id?: string
  name: string
  icon: string
  color: string
  comment: string
  parentId?: string
  currencyId?: string
  balance?: string
  initialAmount?: string
  customFields?: CustomField[]
}

export interface Currency {
  id: string
  name: string
  code: string
  symbol: string
  rate: string
  decimals: number
  updatedAt: string
}

export type CurrencyInput = Omit<Currency, 'id' | 'updatedAt'> & { id?: string }
export type TransactionKind = 'income' | 'expense' | 'transfer' | 'adjustment' | 'assetCreation' | 'loan' | 'repayment' | 'liabilityAdjustment' | 'rateChange'
export type OperationKind = Exclude<TransactionKind, 'assetCreation' | 'rateChange'>

export interface OperationDraft {
  type: OperationKind
  source?: EntityRef
  target?: EntityRef
  debit?: string
  credit?: string
  amount?: string
  adjustment?: 'add' | 'subtract' | 'set'
  date: string
  comment: string
}

export interface TransactionParty {
  id: string
  kind: EntityKind | 'currency'
  name: string
  icon: string
  color: string
}

export interface TransactionAmount {
  amount: string
  currency: Currency
}

export interface BalanceChange {
  id: string
  kind: 'wallet' | 'liability'
  name: string
  before: string
  after: string
  currency: Currency
  beforeCurrency?: Currency
}

export interface OperationPreview {
  changes: BalanceChange[]
  capitalDelta: string
}

export interface Transaction extends OperationPreview {
  id: string
  type: TransactionKind
  source?: TransactionParty
  target?: TransactionParty
  debit?: TransactionAmount
  credit?: TransactionAmount
  date: string
  createdAt?: string
  comment: string
  rateBefore?: string
  rateAfter?: string
}

export interface FinanceSettings {
  hiddenAmounts: boolean
  collapsedSections: SectionId[]
  sectionOrder: SectionId[]
}

export type Settings = FinanceSettings

export interface FinanceData {
  incomeCategories: IncomeCategory[]
  expenseCategories: ExpenseCategory[]
  walletCategories: WalletCategory[]
  wallets: Wallet[]
  liabilities: Liability[]
  currencies: Currency[]
  transactions: Transaction[]
  settings: FinanceSettings
}

export interface FinanceBackup extends FinanceData {
  version: 1
  exportedAt: string
}

export interface OperationData {
  incomeCategories: readonly IncomeCategory[]
  expenseCategories: readonly ExpenseCategory[]
  wallets: readonly Wallet[]
  liabilities: readonly Liability[]
  currencies: readonly Currency[]
}

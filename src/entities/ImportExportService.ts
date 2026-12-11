import { IMPORT_BACKUP_ID, SETTINGS_ID, readFinanceData, type FinanceDb } from '../shared/db/financeDb'
import { isCalendarDate } from '../shared/lib/financeDates'
import { isId } from '../shared/lib/ids'
import { money, parseAmount } from '../shared/lib/money'
import {
  RUB_ID, SECTION_IDS, type BalanceChange, type Currency, type CustomField, type EntityKind,
  type FinanceBackup, type FinanceData, type FinanceSettings, type Transaction, type TransactionAmount, type TransactionKind, type TransactionParty,
} from '../shared/types/finance'
import { normalizeCurrency, rubCurrency } from './CurrencyService'
import { normalizeCustomFields, validateAppearance } from './EntityService'
import { capitalDelta } from './TransactionService'

const ENTITY_KINDS = ['income', 'expense', 'wallet', 'walletCategory', 'liability'] as const satisfies readonly EntityKind[]
const TRANSACTION_KINDS = ['income', 'expense', 'transfer', 'adjustment', 'assetCreation', 'loan', 'repayment', 'liabilityAdjustment', 'rateChange'] as const satisfies readonly TransactionKind[]
const FIELD_TYPES = ['text', 'textarea', 'number', 'date', 'percent', 'url', 'boolean'] as const satisfies readonly CustomField['type'][]

type JsonRecord = Record<string, unknown>

function invalid(label: string): never { throw new Error(`В файле резервной копии неверно заполнено поле «${label}».`) }

function object(value: unknown, label: string): JsonRecord {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return invalid(label)
  return value as JsonRecord
}

function string(value: unknown, label: string): string {
  if (typeof value !== 'string') return invalid(label)
  return value
}

function id(value: unknown, label = 'ID'): string {
  const parsed = string(value, label)
  return isId(parsed) ? parsed : invalid(label)
}

function timestamp(value: unknown, label: string): string {
  const parsed = string(value, label)
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(parsed) || !Number.isFinite(Date.parse(parsed)) || new Date(parsed).toISOString() !== parsed) return invalid(label)
  return parsed
}

function integer(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) return invalid(label)
  return value
}

function choice<T extends string>(value: unknown, choices: readonly T[], label: string): T {
  const selected = choices.find(item => item === value)
  return selected ?? invalid(label)
}

function list<T>(value: unknown, label: string, read: (item: unknown) => T): T[] {
  if (!Array.isArray(value)) return invalid(label)
  return value.map(read)
}

function optional<T>(value: unknown, read: (value: unknown) => T): T | undefined {
  return value === undefined ? undefined : read(value)
}

function bool(value: unknown, label: string): boolean {
  return typeof value === 'boolean' ? value : invalid(label)
}

function amount(value: unknown, fraction: number, label: string): string {
  const parsed = string(value, label)
  if (!/^\d+(?:\.\d+)?$/.test(parsed)) return invalid(label)
  return parseAmount(parsed, fraction).toFixed()
}

function signedAmount(value: unknown, label: string): string {
  const parsed = string(value, label)
  if (!/^-?\d{1,100}(?:\.\d{1,36})?$/.test(parsed)) return invalid(label)
  return money(parsed).toFixed()
}

function unique(values: readonly string[], label: string): void {
  if (new Set(values).size !== values.length) invalid(label)
}

export function defaultSettings(): FinanceSettings {
  return { hiddenAmounts: false, collapsedSections: [], sectionOrder: [...SECTION_IDS] }
}

export function validateSettings(value: unknown): FinanceSettings {
  const row = object(value, 'настройки')
  const section = (item: unknown) => choice(item, SECTION_IDS, 'раздел панели')
  const collapsedSections = list(row.collapsedSections, 'свёрнутые разделы', section)
  const sectionOrder = list(row.sectionOrder, 'порядок разделов', section)
  unique(collapsedSections, 'свёрнутые разделы')
  unique(sectionOrder, 'порядок разделов')
  if (sectionOrder.length !== SECTION_IDS.length) invalid('порядок разделов')
  return { hiddenAmounts: bool(row.hiddenAmounts, 'скрытие сумм'), collapsedSections, sectionOrder }
}

function readCurrency(value: unknown): Currency {
  const row = object(value, 'валюта')
  return normalizeCurrency({
    name: string(row.name, 'название валюты'), code: string(row.code, 'код валюты'), symbol: string(row.symbol, 'символ валюты'),
    rate: amount(row.rate, 18, 'курс'), decimals: integer(row.decimals, 'точность валюты'),
  }, id(row.id), timestamp(row.updatedAt, 'дата обновления курса'))
}

function readBase<T extends EntityKind>(row: JsonRecord, kind: T) {
  if (row.kind !== kind) invalid('тип элемента')
  const value = {
    id: id(row.id), kind, name: string(row.name, 'название'), icon: string(row.icon, 'пиктограмма'), color: string(row.color, 'цвет'),
    comment: string(row.comment, 'комментарий'), order: integer(row.order, 'порядок'),
    createdAt: timestamp(row.createdAt, 'дата создания'), updatedAt: timestamp(row.updatedAt, 'дата изменения'),
  }
  validateAppearance(value)
  return value
}

function readField(value: unknown): CustomField {
  const row = object(value, 'дополнительное поле')
  const type = choice(row.type, FIELD_TYPES, 'тип дополнительного поля')
  return { id: id(row.id), name: string(row.name, 'название поля'), type, value: type === 'boolean' ? bool(row.value, 'значение поля') : string(row.value, 'значение поля') }
}

function readParty(value: unknown): TransactionParty {
  const row = object(value, 'участник операции')
  const party = {
    id: id(row.id), kind: choice(row.kind, [...ENTITY_KINDS, 'currency'] as const, 'тип участника'),
    name: string(row.name, 'название участника'), icon: string(row.icon, 'пиктограмма участника'), color: string(row.color, 'цвет участника'),
  }
  validateAppearance(party)
  return party
}

function readTransactionAmount(value: unknown): TransactionAmount {
  const row = object(value, 'сумма операции')
  const currency = readCurrency(row.currency)
  return { currency, amount: amount(row.amount, currency.decimals, 'сумма операции') }
}

function readChange(value: unknown): BalanceChange {
  const row = object(value, 'изменение остатка')
  const currency = readCurrency(row.currency)
  const beforeCurrency = optional(row.beforeCurrency, readCurrency)
  return {
    id: id(row.id), kind: choice(row.kind, ['wallet', 'liability'] as const, 'тип остатка'),
    name: string(row.name, 'название остатка'), currency, beforeCurrency,
    before: amount(row.before, beforeCurrency?.decimals ?? currency.decimals, 'предыдущий остаток'),
    after: amount(row.after, currency.decimals, 'новый остаток'),
  }
}

function readTransaction(value: unknown): Transaction {
  const row = object(value, 'операция')
  const date = string(row.date, 'дата операции')
  if (!isCalendarDate(date)) invalid('дата операции')
  const rate = (raw: unknown) => {
    const parsed = amount(raw, 18, 'курс операции')
    return money(parsed).gt(0) ? parsed : invalid('курс операции')
  }
  const transaction: Transaction = {
    id: id(row.id), type: choice(row.type, TRANSACTION_KINDS, 'тип операции'), date, comment: string(row.comment, 'комментарий операции'),
    createdAt: optional(row.createdAt, value => timestamp(value, 'время создания операции')),
    source: optional(row.source, readParty), target: optional(row.target, readParty),
    debit: optional(row.debit, readTransactionAmount), credit: optional(row.credit, readTransactionAmount),
    changes: list(row.changes, 'изменения остатков', readChange), capitalDelta: signedAmount(row.capitalDelta, 'изменение капитала'),
    rateBefore: optional(row.rateBefore, rate), rateAfter: optional(row.rateAfter, rate),
  }
  validateTransactionLinks(transaction)
  return transaction
}

function validateTransactionLinks(transaction: Transaction): void {
  const { type, source, target, debit, credit, changes, rateBefore, rateAfter } = transaction
  const participants: Record<TransactionKind, [TransactionParty['kind'] | undefined, TransactionParty['kind'] | undefined]> = {
    income: ['income', 'wallet'], expense: ['wallet', 'expense'], transfer: ['wallet', 'wallet'],
    loan: ['liability', 'wallet'], repayment: ['wallet', 'liability'], adjustment: [undefined, 'wallet'],
    assetCreation: [undefined, 'wallet'], liabilityAdjustment: [undefined, 'liability'], rateChange: [undefined, 'currency'],
  }
  const [from, to] = participants[type]
  if (source?.kind !== from || target?.kind !== to || (source && source.id === target?.id)) invalid('участники операции')

  const accounts = [source, target].filter(party => party?.kind === 'wallet' || party?.kind === 'liability')
  unique(changes.map(item => item.id), 'изменения остатков')
  if (changes.length !== accounts.length || changes.some(change => !accounts.some(item => item?.id === change.id && item.kind === change.kind))) invalid('изменения остатков')

  if (type === 'rateChange') {
    if (!rateBefore || !rateAfter || rateBefore === rateAfter || debit || credit) invalid('курсы операции')
    return
  }
  if (rateBefore || rateAfter || capitalDelta(changes) !== transaction.capitalDelta) invalid('изменение капитала')

  function verifyAmount(party: TransactionParty | undefined, entry: TransactionAmount | undefined, direction: 1 | -1) {
    const change = changes.find(item => item.id === party?.id)
    if (!change || change.beforeCurrency || !entry || !money(entry.amount).gt(0) || entry.currency.id !== change.currency.id || entry.currency.rate !== change.currency.rate ||
      !money(change.after).minus(change.before).eq(money(entry.amount).mul(direction))) invalid('сумма операции')
  }

  if (type === 'income') {
    if (debit) invalid('сумма списания')
    verifyAmount(target, credit, 1)
  } else if (type === 'expense') {
    if (credit) invalid('сумма зачисления')
    verifyAmount(source, debit, -1)
  } else if (source) {
    verifyAmount(source, debit, type === 'loan' ? 1 : -1)
    verifyAmount(target, credit, type === 'repayment' ? -1 : 1)
    if (debit?.currency.id === credit?.currency.id && debit?.amount !== credit?.amount) invalid('суммы перевода')
  } else {
    const change = changes[0]
    if (type === 'assetCreation' && (change.before !== '0' || !credit)) invalid('начальный остаток')
    if (change.beforeCurrency) {
      if (change.beforeCurrency.id === change.currency.id || change.before !== change.after || debit || credit) invalid('смена валюты счёта')
    } else {
      const difference = money(change.after).minus(change.before)
      if (difference.isZero()) {
        if ((debit && debit.amount !== '0') || (credit && credit.amount !== '0') || (debit && credit)) invalid('сумма корректировки')
      } else {
        if (difference.isNegative() ? credit : debit) invalid('сумма корректировки')
        verifyAmount(target, difference.isNegative() ? debit : credit, difference.isNegative() ? -1 : 1)
      }
    }
  }
}

function validateBackup(value: unknown): FinanceBackup {
  const row = object(value, 'файл')
  if (row.version !== 1) throw new Error('Эта версия файла резервной копии не поддерживается.')

  const currencies = list(row.currencies, 'валюты', readCurrency)
  const baseCurrency = currencies.find(currency => currency.id === RUB_ID)
  if (!baseCurrency) invalid('основная валюта')
  unique(currencies.map(currency => currency.code), 'коды валют')
  const byCurrencyId = new Map(currencies.map(currency => [currency.id, currency]))

  const walletCategories = list(row.walletCategories, 'категории кошельков', item => readBase(object(item, 'категория кошельков'), 'walletCategory'))
  const parents = new Set(walletCategories.map(item => item.id))

  function readAccount(account: JsonRecord) {
    const currencyId = id(account.currencyId, 'валюта счёта')
    const currency = byCurrencyId.get(currencyId)
    if (!currency) return invalid('валюта счёта')
    return { currencyId, balance: amount(account.balance, currency.decimals, 'баланс'), customFields: normalizeCustomFields(list(account.customFields, 'дополнительные поля', readField)) }
  }

  const wallets = list(row.wallets, 'кошельки', item => {
    const wallet = object(item, 'кошелёк')
    const parentId = optional(wallet.parentId, raw => id(raw, 'категория кошелька'))
    if (parentId && !parents.has(parentId)) invalid('категория кошелька')
    return { ...readBase(wallet, 'wallet'), ...readAccount(wallet), parentId }
  })

  const liabilities = list(row.liabilities, 'обязательства', item => {
    const liability = object(item, 'обязательство')
    const account = readAccount(liability)
    const status = choice(liability.status, ['active', 'closed'] as const, 'статус обязательства')
    if (status === 'closed' && account.balance !== '0') invalid('остаток закрытого обязательства')
    const currency = byCurrencyId.get(account.currencyId)!
    const initialAmount = optional(liability.initialAmount, raw => amount(raw, currency.decimals, 'первоначальная сумма'))
    return { ...readBase(liability, 'liability'), ...account, status, initialAmount }
  })

  const incomeCategories = list(row.incomeCategories, 'категории доходов', item => readBase(object(item, 'категория доходов'), 'income'))
  const expenseCategories = list(row.expenseCategories, 'категории расходов', item => readBase(object(item, 'категория расходов'), 'expense'))
  const transactions = list(row.transactions, 'операции', readTransaction)
  unique([...wallets, ...walletCategories, ...liabilities, ...incomeCategories, ...expenseCategories, ...currencies, ...transactions].map(item => item.id), 'идентификаторы')

  return {
    version: 1, exportedAt: timestamp(row.exportedAt, 'дата экспорта'), currencies, wallets, walletCategories, liabilities,
    incomeCategories, expenseCategories, transactions, settings: validateSettings(row.settings),
  }
}

export function parseBackup(text: string): FinanceBackup {
  let value: unknown
  try { value = JSON.parse(text) } catch { throw new Error('Файл резервной копии должен содержать корректный JSON.') }
  return validateBackup(value)
}

export function emptyData(): FinanceData {
  return {
    incomeCategories: [], expenseCategories: [], wallets: [], walletCategories: [], liabilities: [], transactions: [],
    currencies: [rubCurrency()], settings: defaultSettings(),
  }
}

export async function exportData(db: FinanceDb): Promise<FinanceBackup> {
  const data = await readFinanceData(db, defaultSettings())
  return { ...data, version: 1, exportedAt: new Date().toISOString() }
}

async function replaceData(db: FinanceDb, data: FinanceData): Promise<void> {
  for (const table of db.tables) await table.clear()
  await Promise.all([
    db.incomeCategories.bulkAdd(data.incomeCategories), db.expenseCategories.bulkAdd(data.expenseCategories),
    db.wallets.bulkAdd(data.wallets), db.walletCategories.bulkAdd(data.walletCategories), db.liabilities.bulkAdd(data.liabilities),
    db.currencies.bulkAdd(data.currencies), db.transactions.bulkAdd(data.transactions),
    db.settings.add({ ...data.settings, id: SETTINGS_ID }),
  ])
}

export async function importData(db: FinanceDb, backup: FinanceBackup): Promise<FinanceBackup> {
  const validated = validateBackup(backup)
  return db.transaction('rw', db.tables, async () => {
    const previousBackup = await exportData(db)
    await replaceData(db, validated)
    await db.backupRecords.add({ id: IMPORT_BACKUP_ID, data: previousBackup })
    return previousBackup
  })
}

export async function hasPreviousBackup(db: FinanceDb): Promise<boolean> {
  return (await db.backupRecords.where(':id').equals(IMPORT_BACKUP_ID).count()) > 0
}

export async function exportPreviousBackup(db: FinanceDb): Promise<FinanceBackup | undefined> {
  return (await db.backupRecords.get(IMPORT_BACKUP_ID))?.data
}

export async function clearData(db: FinanceDb): Promise<void> {
  await db.transaction('rw', db.tables, () => replaceData(db, emptyData()))
}

import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { calculateCapital, periodTotals, walletCategoryTotal } from '../src/entities/BalanceService'
import { saveCurrency } from '../src/entities/CurrencyService'
import { closeLiability, moveWallet, removeEntity, reorder, saveEntity } from '../src/entities/EntityService'
import { clearData, exportData, exportPreviousBackup, importData, parseBackup } from '../src/entities/ImportExportService'
import { commitOperation, previewOperation } from '../src/entities/TransactionService'
import { operationForDrop } from '../src/entities/TransferService'
import { FinanceDb } from '../src/shared/db/financeDb'
import { newId } from '../src/shared/lib/ids'
import { parseAmount } from '../src/shared/lib/money'
import { RUB_ID, type EntityInput, type OperationDraft } from '../src/shared/types/finance'

const date = '2026-01-15'
const baseEntity = { icon: 'Wallet', color: '#1688F5', name: 'Кошелёк', comment: '' }
const metadata = { date, comment: '' }
let db: FinanceDb

function createEntity(input: Pick<EntityInput, 'kind'> & Partial<EntityInput>) {
  return saveEntity(db, { ...baseEntity, ...input })
}

function commit(operation: Omit<OperationDraft, 'date' | 'comment'>, operationDate = date) {
  return commitOperation(db, { ...operation, date: operationDate, comment: '' })
}

async function capital() {
  return calculateCapital(await db.wallets.toArray(), await db.liabilities.toArray(), await db.currencies.toArray())
}

beforeEach(async () => {
  db = new FinanceDb(`finance-test:${newId()}`)
  await clearData(db)
})

afterEach(async () => {
  vi.restoreAllMocks()
  await db.delete()
})

describe('учёт капитала', () => {
  it('суммирует вложенные активы один раз и исключает закрытый долг', async () => {
    const category = await createEntity({ kind: 'walletCategory' })
    const usd = await saveCurrency(db, { name: 'Доллар США', code: 'USD', symbol: '$', rate: '90.25', decimals: 2 })
    await createEntity({ kind: 'wallet', balance: '10', currencyId: usd.id, parentId: category.id })
    await createEntity({ kind: 'wallet', balance: '13.25', parentId: category.id })
    await createEntity({ kind: 'wallet', balance: '7' })
    const liability = await createEntity({ kind: 'liability', balance: '400' })
    expect(walletCategoryTotal(category.id, await db.wallets.toArray(), await db.currencies.toArray())).toBe('915.75')
    expect(await capital()).toEqual({ assets: '922.75', liabilities: '400', net: '522.75' })

    await closeLiability(db, liability.id)
    expect(await capital()).toEqual({ assets: '922.75', liabilities: '0', net: '922.75' })
    expect(await db.liabilities.get(liability.id)).toMatchObject({ status: 'closed', balance: '0' })
  })

  it('отражает перемещение кошельков и сохраняет их при удалении категории', async () => {
    const first = await createEntity({ kind: 'walletCategory', name: 'Первые активы' })
    const second = await createEntity({ kind: 'walletCategory', name: 'Вторые активы' })
    const wallet = await createEntity({ kind: 'wallet', balance: '50' })
    await reorder(db, wallet, first)
    expect(await db.wallets.get(wallet.id)).toMatchObject({ order: 0 })
    expect(await db.walletCategories.get(first.id)).toMatchObject({ order: 1 })
    await moveWallet(db, wallet.id, second.id)
    expect(await db.wallets.get(wallet.id)).toMatchObject({ parentId: second.id, balance: '50' })
    await removeEntity(db, second)
    expect((await db.wallets.get(wallet.id))?.parentId).toBeUndefined()
    expect((await capital()).assets).toBe('50')
  })
})

describe('операции', () => {
  it('учитывает доходы и расходы только за их месяц и хранит валютные снимки', async () => {
    const currency = await saveCurrency(db, { name: 'Евро', code: 'EUR', symbol: '€', rate: '100', decimals: 2 })
    const wallet = await createEntity({ kind: 'wallet', currencyId: currency.id })
    const income = await createEntity({ kind: 'income', name: 'Зарплата' })
    const expense = await createEntity({ kind: 'expense', name: 'Продукты' })
    await commit({ type: 'income', source: income, target: wallet, amount: '20' })
    await commit({ type: 'expense', source: wallet, target: expense, amount: '4' })
    await commit({ type: 'expense', source: wallet, target: expense, amount: '1' }, '2026-02-01')
    await commit({ type: 'adjustment', target: wallet, adjustment: 'add', amount: '2' })
    await saveCurrency(db, { ...currency, rate: '110' })
    const transactions = await db.transactions.toArray()

    expect(periodTotals(transactions, '2026-01')).toEqual({ income: '2000', expense: '400', byCategory: { [income.id]: '2000', [expense.id]: '400' } })
    expect(periodTotals(transactions, '2026-02').expense).toBe('100')
    expect(transactions.find(item => item.type === 'rateChange')).toMatchObject({ rateBefore: '100', rateAfter: '110', capitalDelta: '170' })
    expect(await db.wallets.get(wallet.id)).toMatchObject({ balance: '17' })
    expect((await capital()).net).toBe('1870')
  })

  it('переводит между кошельками одной валюты без изменения капитала', async () => {
    const source = await createEntity({ kind: 'wallet', balance: '100' })
    const target = await createEntity({ kind: 'wallet', balance: '15' })
    const result = await commit({ type: 'transfer', source, target, amount: '25.01' })
    expect(result).toMatchObject({ capitalDelta: '0', debit: { amount: '25.01' }, credit: { amount: '25.01' } })
    expect(await db.wallets.get(source.id)).toMatchObject({ balance: '74.99' })
    expect(await db.wallets.get(target.id)).toMatchObject({ balance: '40.01' })
    const totals = periodTotals(await db.transactions.toArray(), '2026-01')
    expect(totals).toEqual({ income: '0', expense: '0', byCategory: {} })
  })

  it('показывает влияние отдельной суммы зачисления при переводе между валютами', async () => {
    const usd = await saveCurrency(db, { name: 'Доллар США', code: 'USD', symbol: '$', rate: '90', decimals: 2 })
    const source = await createEntity({ kind: 'wallet', balance: '200' })
    const target = await createEntity({ kind: 'wallet', balance: '12', currencyId: usd.id })
    const data = await exportData(db)
    const operation = { ...metadata, type: 'transfer', source, target, debit: '100', credit: '1.05' } as const
    expect(previewOperation(operation, data).capitalDelta).toBe('-5.5')
    expect((await capital()).net).toBe('1280')
    await commitOperation(db, operation)
    expect((await capital()).net).toBe('1274.5')
  })

  it('получает заём и погашает основной долг по двум балансам', async () => {
    const wallet = await createEntity({ kind: 'wallet', balance: '100' })
    const debt = await createEntity({ kind: 'liability', balance: '30' })
    const loan = await commit({ type: 'loan', source: debt, target: wallet, amount: '20' })
    const repayment = await commit({ type: 'repayment', source: wallet, target: debt, amount: '15' })
    expect(loan.capitalDelta).toBe('0')
    expect(repayment.capitalDelta).toBe('0')
    expect(await capital()).toEqual({ assets: '105', liabilities: '35', net: '70' })
    await expect(commit({ type: 'repayment', source: wallet, target: debt, amount: '36' })).rejects.toThrow('превышает остаток')
    expect(await capital()).toEqual({ assets: '105', liabilities: '35', net: '70' })
  })

  it('добавляет, вычитает и перезаписывает остатки без движения доходов и расходов', async () => {
    const wallet = await createEntity({ kind: 'wallet', balance: '5' })
    const debt = await createEntity({ kind: 'liability', balance: '1' })
    await commit({ type: 'adjustment', adjustment: 'add', amount: '2.5', target: wallet })
    await commit({ type: 'adjustment', adjustment: 'subtract', amount: '0.5', target: wallet })
    const update = await commit({ type: 'liabilityAdjustment', adjustment: 'set', amount: '2', target: debt })
    expect(update.changes[0]).toMatchObject({ before: '1', after: '2' })
    expect(await capital()).toEqual({ assets: '7', liabilities: '2', net: '5' })
    expect(periodTotals(await db.transactions.toArray(), '2026-01')).toEqual({ income: '0', expense: '0', byCategory: {} })
  })

  it('откатывает запись баланса, если сохранение истории завершилось ошибкой', async () => {
    const income = await createEntity({ kind: 'income' })
    const wallet = await createEntity({ kind: 'wallet', balance: '20' })
    const failures = vi.spyOn(db.transactions, 'add').mockRejectedValueOnce(new Error('Ошибка записи'))
    await expect(commit({ type: 'income', source: income, target: wallet, amount: '3' })).rejects.toThrow('Ошибка записи')
    expect(failures).toHaveBeenCalledOnce()
    expect(await db.wallets.get(wallet.id)).toMatchObject({ balance: '20' })
    expect(await db.transactions.count()).toBe(1)
  })

  it('отклоняет повторное конкурентное списание, когда средств хватило на одно', async () => {
    const expense = await createEntity({ kind: 'expense' })
    const wallet = await createEntity({ kind: 'wallet', balance: '10' })
    const operation = { type: 'expense', source: wallet, target: expense, amount: '9' } as const
    const attempts = await Promise.allSettled([commit(operation), commit(operation)])
    expect(attempts.map(result => result.status).sort()).toEqual(['fulfilled', 'rejected'])
    expect(await db.wallets.get(wallet.id)).toMatchObject({ balance: '1' })
  })
})

describe('проверка ввода', () => {
  it('принимает десятичные строки без ошибок двоичной арифметики', () => {
    expect(parseAmount('1 235,20', 2).toFixed()).toBe('1235.2')
    expect(parseAmount('0.1').plus(parseAmount('0.2')).toFixed()).toBe('0.3')
    for (const raw of ['-1', '1e3', 'Infinity', '1.001', '1 2', '']) expect(() => parseAmount(raw, 2)).toThrow()
  })

  it('разрешает только предусмотренные направления перетаскивания', () => {
    const income = { id: 'income', kind: 'income' } as const
    const expense = { id: 'expense', kind: 'expense' } as const
    const wallet = { id: 'wallet', kind: 'wallet' } as const
    const group = { id: 'group', kind: 'walletCategory' } as const
    const debt = { id: 'debt', kind: 'liability' } as const
    expect(operationForDrop(income, group)).toBe('income')
    expect(operationForDrop(group, expense)).toBe('expense')
    expect(operationForDrop(wallet, group)).toBe('transfer')
    expect(operationForDrop(wallet, debt)).toBe('repayment')
    expect(operationForDrop(debt, wallet)).toBe('loan')
    expect(operationForDrop(expense, wallet)).toBeUndefined()
    expect(operationForDrop(wallet, wallet)).toBeUndefined()
    expect(operationForDrop(income, expense)).toBeUndefined()
  })
})

describe('резервные копии', () => {
  it('восстанавливает все сущности, настройки и снимки удалённых категорий', async () => {
    const income = await createEntity({ kind: 'income', name: 'Подработка' })
    const wallet = await createEntity({ kind: 'wallet', currencyId: RUB_ID })
    await commit({ type: 'income', source: income, target: wallet, amount: '10' })
    await removeEntity(db, income)
    const backup = parseBackup(JSON.stringify(await exportData(db)))
    await clearData(db)

    await importData(db, { ...backup, settings: { ...backup.settings, hiddenAmounts: true } })
    const restored = await exportData(db)
    expect(restored.settings.hiddenAmounts).toBe(true)
    expect(restored.incomeCategories).toEqual([])
    expect(restored.transactions.find(item => item.type === 'income')?.source?.name).toBe('Подработка')
    expect(await db.wallets.get(wallet.id)).toMatchObject({ balance: '10' })
  })

  it('отклоняет неверную версию и нарушенные связи в файле', async () => {
    const wallet = await createEntity({ kind: 'wallet', balance: '10' })
    const backup = await exportData(db)
    expect(() => parseBackup(JSON.stringify({ ...backup, version: 2 }))).toThrow('версия')
    expect(() => parseBackup(JSON.stringify({ ...backup, wallets: [{ ...wallet, parentId: newId() }] }))).toThrow('категория кошелька')
    expect(() => parseBackup(JSON.stringify({ ...backup, wallets: [{ ...wallet, currencyId: newId() }] }))).toThrow('валюта счёта')
  })

  it('сохраняет текущую базу, если запись импортируемых данных не удалась', async () => {
    const wallet = await createEntity({ kind: 'wallet', balance: '25' })
    const backup = await exportData(db)
    vi.spyOn(db.currencies, 'bulkAdd').mockRejectedValueOnce(new Error('Ошибка записи'))

    await expect(importData(db, { ...backup, wallets: [], transactions: [] })).rejects.toThrow('Ошибка записи')
    expect(await db.wallets.get(wallet.id)).toMatchObject({ balance: '25' })
    expect(await db.currencies.get(RUB_ID)).toBeDefined()
    expect(await db.transactions.count()).toBe(1)
    expect(await exportPreviousBackup(db)).toBeUndefined()
  })

  it('сохраняет копию состояния до импорта без вложения её в обычный экспорт', async () => {
    const wallet = await createEntity({ kind: 'wallet', balance: '25' })
    const backup = await exportData(db)
    const previous = await importData(db, { ...backup, wallets: [], transactions: [] })

    expect(previous.wallets).toEqual([expect.objectContaining({ id: wallet.id, balance: '25' })])
    expect(await exportPreviousBackup(db)).toEqual(previous)
    expect(await exportData(db)).toMatchObject({ wallets: [], transactions: [] })
    expect((await exportData(db)).settings).not.toHaveProperty('previousBackup')
    await clearData(db)
    expect(await exportPreviousBackup(db)).toBeUndefined()
  })
})

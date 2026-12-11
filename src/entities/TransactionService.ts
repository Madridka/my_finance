import type Decimal from 'decimal.js'
import { isCalendarDate } from '../shared/lib/financeDates'
import { newId } from '../shared/lib/ids'
import { currencyValue, money, parseAmount, sumMoney } from '../shared/lib/money'
import type {
  BalanceChange, Currency, EntityRef, FinanceEntity, Liability, OperationData, OperationDraft,
  OperationPreview, Transaction, TransactionAmount, TransactionParty, Wallet,
} from '../shared/types/finance'
import type { FinanceDb } from '../shared/db/financeDb'
import { requireActiveLiability } from './LiabilityService'
import { operationForDrop } from './TransferService'

type Account = Wallet | Liability
type PreparedTransaction = Omit<Transaction, 'id'>

function findEntity(ref: EntityRef | undefined, data: OperationData): FinanceEntity | undefined {
  if (!ref) return undefined

  switch (ref.kind) {
    case 'income': return data.incomeCategories.find(item => item.id === ref.id)
    case 'expense': return data.expenseCategories.find(item => item.id === ref.id)
    case 'wallet': return data.wallets.find(item => item.id === ref.id)
    case 'liability': return data.liabilities.find(item => item.id === ref.id)
    case 'walletCategory': return undefined
  }
}

export function snapshot(entity: FinanceEntity): TransactionParty {
  return { id: entity.id, kind: entity.kind, name: entity.name, icon: entity.icon, color: entity.color }
}

function account(entity?: FinanceEntity): Account | undefined {
  if (entity?.kind === 'liability') requireActiveLiability(entity)
  return entity?.kind === 'wallet' || entity?.kind === 'liability' ? entity : undefined
}

function currencyFor(entity: Account, currencies: readonly Currency[]): Currency {
  const currency = currencies.find(item => item.id === entity.currencyId)
  if (!currency) throw new Error('Валюта не найдена.')
  return currency
}

function positiveAmount(raw: string | undefined, currency: Currency): TransactionAmount {
  const amount = parseAmount(raw ?? '', currency.decimals)
  if (!amount.gt(0)) throw new Error('Сумма должна быть больше нуля.')
  return { amount: amount.toFixed(), currency: { ...currency } }
}

function firstAmount(...amounts: (string | undefined)[]): string | undefined {
  return amounts.find(amount => amount?.trim())
}

export function balanceChange(entity: Account, after: Decimal, currency: Currency, beforeCurrency?: Currency): BalanceChange {
  if (after.isNegative()) {
    throw new Error(entity.kind === 'wallet' ? 'На кошельке недостаточно средств.' : 'Сумма превышает остаток задолженности.')
  }
  const value = parseAmount(after.toFixed(), currency.decimals)
  return { id: entity.id, kind: entity.kind, name: entity.name, before: entity.balance, after: value.toFixed(), currency: { ...currency }, beforeCurrency }
}

export function capitalDelta(changes: readonly BalanceChange[]): string {
  return sumMoney(changes.map(change => {
    const before = currencyValue(change.before, change.beforeCurrency?.rate ?? change.currency.rate)
    const after = currencyValue(change.after, change.currency.rate)
    return change.kind === 'wallet' ? after.minus(before) : before.minus(after)
  })).toFixed()
}

export function prepareOperation(draft: OperationDraft, data: OperationData): PreparedTransaction {
  if (!isCalendarDate(draft.date)) throw new Error('Укажите корректную дату операции.')
  const source = findEntity(draft.source, data)
  const target = findEntity(draft.target, data)
  const sourceAccount = account(source)
  const targetAccount = account(target)
  const changes: BalanceChange[] = []
  let debit: TransactionAmount | undefined
  let credit: TransactionAmount | undefined

  if (draft.type === 'adjustment' || draft.type === 'liabilityAdjustment') {
    const expectedKind = draft.type === 'adjustment' ? 'wallet' : 'liability'
    if (targetAccount?.kind !== expectedKind || draft.source || !draft.adjustment) {
      throw new Error('Выберите объект и способ корректировки.')
    }

    const currency = currencyFor(targetAccount, data.currencies)
    const before = money(targetAccount.balance)
    const amount = parseAmount(draft.amount ?? '', currency.decimals)
    if (draft.adjustment !== 'set' && amount.isZero()) throw new Error('Сумма должна быть больше нуля.')
    const after = draft.adjustment === 'set' ? amount : draft.adjustment === 'add' ? before.plus(amount) : before.minus(amount)
    changes.push(balanceChange(targetAccount, after, currency))

    const difference = after.minus(before)
    if (difference.isNegative()) debit = { amount: difference.abs().toFixed(), currency: { ...currency } }
    if (difference.gt(0)) credit = { amount: difference.toFixed(), currency: { ...currency } }
  } else {
    if (!source || !target || operationForDrop(source, target) !== draft.type) {
      throw new Error('Выберите совместимые источник и получателя.')
    }

    const sourceCurrency = sourceAccount && currencyFor(sourceAccount, data.currencies)
    const targetCurrency = targetAccount && currencyFor(targetAccount, data.currencies)

    if (sourceCurrency && targetCurrency) {
      if (sourceCurrency.id === targetCurrency.id) {
        const shared = firstAmount(draft.amount, draft.debit, draft.credit)
        debit = positiveAmount(firstAmount(draft.debit, shared), sourceCurrency)
        credit = positiveAmount(firstAmount(draft.credit, shared), targetCurrency)
        if (debit.amount !== credit.amount) throw new Error('Для одной валюты суммы должны совпадать.')
      } else {
        debit = positiveAmount(draft.debit, sourceCurrency)
        credit = positiveAmount(draft.credit, targetCurrency)
      }
    } else if (targetCurrency) {
      credit = positiveAmount(firstAmount(draft.amount, draft.credit, draft.debit), targetCurrency)
    } else if (sourceCurrency) {
      debit = positiveAmount(firstAmount(draft.amount, draft.debit, draft.credit), sourceCurrency)
    }

    if (sourceAccount && debit) {
      const before = money(sourceAccount.balance)
      const after = draft.type === 'loan' ? before.plus(debit.amount) : before.minus(debit.amount)
      changes.push(balanceChange(sourceAccount, after, debit.currency))
    }
    if (targetAccount && credit) {
      const before = money(targetAccount.balance)
      const after = draft.type === 'repayment' ? before.minus(credit.amount) : before.plus(credit.amount)
      changes.push(balanceChange(targetAccount, after, credit.currency))
    }
  }

  return {
    type: draft.type, date: draft.date, comment: draft.comment.trim(),
    source: source && snapshot(source), target: target && snapshot(target), debit, credit,
    changes, capitalDelta: capitalDelta(changes),
  }
}

export function previewOperation(draft: OperationDraft, data: OperationData): OperationPreview {
  const { changes, capitalDelta: delta } = prepareOperation(draft, data)
  return { changes, capitalDelta: delta }
}

export async function commitOperation(db: FinanceDb, draft: OperationDraft): Promise<Transaction> {
  return db.transaction('rw', [db.incomeCategories, db.expenseCategories, db.wallets, db.liabilities, db.currencies, db.transactions], async () => {
    const [incomeCategories, expenseCategories, wallets, liabilities, currencies] = await Promise.all([
      db.incomeCategories.toArray(), db.expenseCategories.toArray(), db.wallets.toArray(), db.liabilities.toArray(), db.currencies.toArray(),
    ])
    const updatedAt = new Date().toISOString()
    const operation = { id: newId(), createdAt: updatedAt, ...prepareOperation(draft, { incomeCategories, expenseCategories, wallets, liabilities, currencies }) }

    for (const change of operation.changes) {
      const table = change.kind === 'wallet' ? db.wallets : db.liabilities
      await table.update(change.id, { balance: change.after, updatedAt })
    }

    await db.transactions.add(operation)
    return operation
  })
}

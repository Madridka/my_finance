import type { Transaction, TransactionKind } from '../../shared/types/finance'

export interface HistoryOption {
  id: string
  name: string
}

export interface HistoryFilter {
  from: string
  to: string
  category: string
  wallet: string
  liability: string
}

export const transactionLabels: Record<TransactionKind, string> = {
  income: 'Доход',
  expense: 'Расход',
  transfer: 'Перевод',
  adjustment: 'Корректировка баланса',
  assetCreation: 'Создание актива',
  loan: 'Получение займа',
  repayment: 'Погашение задолженности',
  liabilityAdjustment: 'Корректировка задолженности',
  rateChange: 'Изменение курса',
}

export function transactionTitle(transaction: Transaction): string {
  switch (transaction.type) {
    case 'income': return transaction.source?.name ?? transactionLabels.income
    case 'expense': return transaction.target?.name ?? transactionLabels.expense
    default: return transactionLabels[transaction.type]
  }
}

export function mostRecentFirst(a: Transaction, b: Transaction): number {
  return b.date.localeCompare(a.date) || (b.createdAt ?? '').localeCompare(a.createdAt ?? '') || b.id.localeCompare(a.id)
}

export function searchableEntities(
  existing: readonly HistoryOption[],
  transactions: readonly Transaction[],
  kinds: readonly string[],
): HistoryOption[] {
  const options = new Map<string, HistoryOption>()
  for (const transaction of transactions) {
    for (const reference of [transaction.source, transaction.target]) {
      if (reference && kinds.includes(reference.kind)) {
        options.set(reference.id, { id: reference.id, name: reference.name })
      }
    }
  }
  for (const item of existing) options.set(item.id, { id: item.id, name: item.name })
  return [...options.values()].sort((first, second) => first.name.localeCompare(second.name, 'ru'))
}

export function filterTransactions(
  transactions: readonly Transaction[],
  filter: HistoryFilter,
  type: TransactionKind | '',
  search: string,
): Transaction[] {
  const query = search.trim().toLocaleLowerCase('ru')
  return transactions.filter((transaction) => {
    if (type && transaction.type !== type) return false
    const day = transaction.date.slice(0, 10)
    if ((filter.from && day < filter.from) || (filter.to && day > filter.to)) return false
    const references = [transaction.source, transaction.target]
    if ([filter.category, filter.wallet, filter.liability].some((id) => id && !references.some((item) => item?.id === id))) return false
    const text = [transactionTitle(transaction), transactionLabels[transaction.type], transaction.source?.name, transaction.target?.name, transaction.comment].join(' ')
    return text.toLocaleLowerCase('ru').includes(query)
  })
}

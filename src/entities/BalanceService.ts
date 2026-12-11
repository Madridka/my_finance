import { currencyValue, sumMoney } from '../shared/lib/money'
import type { Currency, Liability, Transaction, Wallet } from '../shared/types/finance'

export function rubValue(amount: string, currencyId: string, currencies: readonly Currency[]): string {
  const currency = currencies.find(item => item.id === currencyId)
  if (!currency) throw new Error('Валюта не найдена.')
  return currencyValue(amount, currency.rate).toFixed()
}

export function calculateCapital(wallets: readonly Wallet[], liabilities: readonly Liability[], currencies: readonly Currency[]) {
  const assets = sumMoney(wallets.map(wallet => rubValue(wallet.balance, wallet.currencyId, currencies)))
  const debt = sumMoney(liabilities.filter(item => item.status === 'active').map(item => rubValue(item.balance, item.currencyId, currencies)))
  return { assets: assets.toFixed(), liabilities: debt.toFixed(), net: assets.minus(debt).toFixed() }
}

export function walletCategoryTotal(categoryId: string, wallets: readonly Wallet[], currencies: readonly Currency[]): string {
  return sumMoney(wallets.filter(wallet => wallet.parentId === categoryId)
    .map(wallet => rubValue(wallet.balance, wallet.currencyId, currencies))).toFixed()
}

export function periodTotals(transactions: readonly Transaction[], month: string) {
  const byCategory: Record<string, string> = {}
  const income: string[] = []
  const expense: string[] = []

  for (const transaction of transactions) {
    if (transaction.date.slice(0, 7) !== month) continue
    const earning = transaction.type === 'income'
    if (!earning && transaction.type !== 'expense') continue
    const amount = earning ? transaction.credit : transaction.debit
    if (!amount) continue
    const rub = currencyValue(amount.amount, amount.currency.rate).toFixed()
    const category = earning ? transaction.source : transaction.target
    if (category) byCategory[category.id] = sumMoney([byCategory[category.id] ?? '0', rub]).toFixed()
    const totals = earning ? income : expense
    totals.push(rub)
  }

  return { income: sumMoney(income).toFixed(), expense: sumMoney(expense).toFixed(), byCategory }
}

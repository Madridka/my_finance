import type { FinanceDb } from '../shared/db/financeDb'
import { today } from '../shared/lib/financeDates'
import { newId } from '../shared/lib/ids'
import { MAX_AMOUNT_FRACTION, money, parseAmount } from '../shared/lib/money'
import { RUB_ID, type Currency, type CurrencyInput } from '../shared/types/finance'
import { calculateCapital } from './BalanceService'

export { RUB_ID }

export function rubCurrency(): Currency {
  return { id: RUB_ID, name: 'Российский рубль', code: 'RUB', symbol: '₽', rate: '1', decimals: 2, updatedAt: new Date().toISOString() }
}

export function normalizeCurrency(input: CurrencyInput, id: string, updatedAt: string): Currency {
  const name = input.name.trim()
  const code = input.code.trim().toUpperCase()
  const symbol = input.symbol.trim()
  const rate = parseAmount(input.rate)

  if (!name || name.length > 80) throw new Error('Укажите название валюты длиной до 80 символов.')
  if (!/^[\p{L}\p{N}][\p{L}\p{N}._-]{0,11}$/u.test(code)) throw new Error('Укажите код из 1–12 букв, цифр, точек, дефисов или знаков подчёркивания.')
  if (!symbol || symbol.length > 12) throw new Error('Укажите символ валюты длиной до 12 знаков.')
  if (!rate.gt(0)) throw new Error('Курс должен быть больше нуля.')
  if (!Number.isInteger(input.decimals) || input.decimals < 0 || input.decimals > MAX_AMOUNT_FRACTION) {
    throw new Error(`Точность должна быть целым числом от 0 до ${MAX_AMOUNT_FRACTION}.`)
  }
  if (id === RUB_ID && (code !== 'RUB' || !rate.eq(1) || input.decimals !== 2)) throw new Error('Для рубля задан курс 1 и точность 2 знака.')
  if (id !== RUB_ID && code === 'RUB') throw new Error('Рубль уже используется как основная валюта.')
  return { id, name, code, symbol, rate: rate.toFixed(), decimals: input.decimals, updatedAt }
}

export async function saveCurrency(db: FinanceDb, input: CurrencyInput): Promise<Currency> {
  return db.transaction('rw', [db.currencies, db.wallets, db.liabilities, db.transactions], async () => {
    const [currencies, wallets, liabilities] = await Promise.all([db.currencies.toArray(), db.wallets.toArray(), db.liabilities.toArray()])
    const existing = currencies.find(item => item.id === input.id)
    if (input.id && !existing) throw new Error('Валюта не найдена.')

    const timestamp = new Date().toISOString()
    const currency = normalizeCurrency(input, existing?.id ?? newId(), timestamp)
    if (currencies.some(item => item.code === currency.code && item.id !== currency.id)) throw new Error('Такой код валюты уже используется.')
    if (existing?.rate === currency.rate) currency.updatedAt = existing.updatedAt

    if (existing && currency.decimals < existing.decimals) {
      const accounts = [...wallets, ...liabilities].filter(item => item.currencyId === currency.id)
      if (accounts.some(item => money(item.balance).decimalPlaces() > currency.decimals ||
        (item.kind === 'liability' && item.initialAmount !== undefined && money(item.initialAmount).decimalPlaces() > currency.decimals))) {
        throw new Error('Новая точность меньше точности одного из текущих остатков или начальных сумм.')
      }
    }

    await db.currencies.put(currency)
    if (existing && currency.rate !== existing.rate) {
      const before = calculateCapital(wallets, liabilities, currencies)
      const after = calculateCapital(wallets, liabilities, currencies.map(item => item.id === currency.id ? currency : item))
      await db.transactions.add({
        id: newId(), type: 'rateChange', date: today(), createdAt: timestamp, comment: '', changes: [],
        target: { id: currency.id, kind: 'currency', name: currency.code, icon: 'coins', color: '#1688F5' },
        rateBefore: existing.rate, rateAfter: currency.rate, capitalDelta: money(after.net).minus(before.net).toFixed(),
      })
    }
    return currency
  })
}

export async function removeCurrency(db: FinanceDb, id: string): Promise<void> {
  if (id === RUB_ID) throw new Error('Основную валюту удалить нельзя.')
  await db.transaction('rw', [db.currencies, db.wallets, db.liabilities], async () => {
    const [wallet, liability] = await Promise.all([
      db.wallets.where('currencyId').equals(id).first(), db.liabilities.where('currencyId').equals(id).first(),
    ])
    if (wallet || liability) throw new Error('Сначала укажите другую валюту в связанных кошельках и обязательствах.')
    await db.currencies.delete(id)
  })
}

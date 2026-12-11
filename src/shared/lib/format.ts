import type { Currency } from '../types/finance'
import { money } from './money'

export function formatMoney(
  amount: string,
  currency: Pick<Currency, 'decimals' | 'symbol'> = { decimals: 2, symbol: '₽' },
  hidden = false,
): string {
  if (hidden) return '••••'
  const rounded = money(amount).toDecimalPlaces(currency.decimals)
  const [whole, fraction] = (rounded.isZero() ? '0' : rounded.toFixed()).split('.')
  const integer = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f').replace(/^-/, '−')
  const decimals = fraction?.replace(/0+$/, '')
  return `${integer}${decimals ? `,${decimals}` : ''}\u00a0${currency.symbol}`
}

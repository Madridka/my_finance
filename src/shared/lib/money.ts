import Decimal from 'decimal.js'

const Money = Decimal.clone({ precision: 100 })

export const MAX_AMOUNT_FRACTION = 18
const MAX_AMOUNT_DIGITS = 24

/** Parse user input without passing through a binary floating-point value. */
export function parseAmount(raw: string, fraction = MAX_AMOUNT_FRACTION): Decimal {
  const value = raw.trim().replace(',', '.')
  const groups = '[ \\u00A0\\u202F]'
  const wholePart = `(?:\\d+|\\d{1,3}(?:${groups}\\d{3})+)`
  const pattern = new RegExp(`^${wholePart}${fraction ? `(?:\\.\\d{1,${fraction}})?` : ''}$`)
  const ungrouped = value.replace(/[ \u00A0\u202F]/g, '')

  if (!pattern.test(value) || ungrouped.split('.')[0].length > MAX_AMOUNT_DIGITS) {
    throw new Error(fraction ? `Введите число с точностью до ${fraction} знаков после запятой.` : 'Введите целое число.')
  }

  return new Money(ungrouped)
}

export function money(value: Decimal.Value): Decimal {
  return new Money(value)
}

export function currencyValue(balance: Decimal.Value, rate: Decimal.Value): Decimal {
  return money(balance).mul(rate)
}

export function sumMoney(values: Iterable<Decimal.Value>): Decimal {
  let total = money(0)
  for (const value of values) total = total.plus(value)
  return total
}

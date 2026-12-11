import { format, isValid, parseISO } from 'date-fns'

export function today(): string {
  return format(new Date(), 'yyyy-MM-dd')
}

export function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = parseISO(value)
  return isValid(date) && format(date, 'yyyy-MM-dd') === value
}

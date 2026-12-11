import type { Liability } from '../shared/types/finance'

export function requireActiveLiability(liability: Liability): void {
  if (liability.status === 'closed') throw new Error('Обязательство уже закрыто.')
}

export function closeLiabilityBalance(liability: Liability, updatedAt: string): Liability {
  requireActiveLiability(liability)
  return { ...liability, balance: '0', status: 'closed', updatedAt }
}

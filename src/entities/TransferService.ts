import type { EntityKind, EntityRef, OperationKind } from '../shared/types/finance'

function financialKind(kind: EntityKind): EntityKind {
  return kind === 'walletCategory' ? 'wallet' : kind
}

export function operationForDrop(source: EntityRef, target: EntityRef): OperationKind | undefined {
  if (source.kind === target.kind && source.id === target.id) return undefined

  const from = financialKind(source.kind)
  const to = financialKind(target.kind)

  if (from === 'income' && to === 'wallet') return 'income'
  if (from === 'wallet' && to === 'expense') return 'expense'
  if (from === 'wallet' && to === 'wallet') return 'transfer'
  if (from === 'wallet' && to === 'liability') return 'repayment'
  if (from === 'liability' && to === 'wallet') return 'loan'
  return undefined
}

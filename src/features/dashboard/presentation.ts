import { format } from 'date-fns'
import { ref } from 'vue'
import { operationForDrop } from '../../entities/TransferService'
import type { EntityKind, EntityRef, FinanceEntity, SectionId, Wallet } from '../../shared/types/finance'

export const panelMonth = ref(format(new Date(), 'yyyy-MM'))

export const sectionDisplay: Record<SectionId, {
  title: string; subtitle: string; icon: string; color: string; kind: EntityKind;
  suggestions: { name: string; icon: string; color: string }[];
}> = {
  income: {
    title: 'Доходы', subtitle: 'За выбранный месяц', icon: 'arrow-down-left', color: '#237f59', kind: 'income',
    suggestions: [
      { name: 'Зарплата', icon: 'briefcase', color: '#3a9d69' },
      { name: 'Подработка', icon: 'laptop', color: '#3a8b7a' },
      { name: 'Подарки', icon: 'gift', color: '#9a67c7' },
    ],
  },
  wallets: {
    title: 'Кошельки', subtitle: 'Текущая стоимость', icon: 'wallet', color: '#2863da', kind: 'wallet',
    suggestions: [
      { name: 'Карта', icon: 'credit-card', color: '#3c7ee9' },
      { name: 'Наличные', icon: 'banknote', color: '#359bd5' },
      { name: 'Накопления', icon: 'coins', color: '#ba7d12' },
    ],
  },
  expense: {
    title: 'Расходы', subtitle: 'За выбранный месяц', icon: 'arrow-up-right', color: '#c34a53', kind: 'expense',
    suggestions: [
      { name: 'Продукты', icon: 'shopping-basket', color: '#e16b63' },
      { name: 'Дом', icon: 'house', color: '#279787' },
      { name: 'Транспорт', icon: 'car', color: '#6576c9' },
    ],
  },
  liabilities: {
    title: 'Обязательства', subtitle: 'Текущий остаток', icon: 'landmark', color: '#8e4cac', kind: 'liability',
    suggestions: [
      { name: 'Кредит', icon: 'landmark', color: '#8e58b7' },
      { name: 'Ипотека', icon: 'house', color: '#7370c1' },
      { name: 'Рассрочка', icon: 'receipt', color: '#ba62a2' },
    ],
  },
}

export function entityPath(entity: EntityRef) {
  return { name: 'entity', params: { kind: entity.kind, id: entity.id } }
}

export function entityKey(entity: EntityRef) {
  return `${entity.kind}:${entity.id}`
}

function availableWallets(entity: FinanceEntity, wallets: readonly Wallet[]): string[] {
  if (entity.kind === 'walletCategory') return wallets.filter((wallet) => wallet.parentId === entity.id).map((wallet) => wallet.id)
  return entity.kind === 'wallet' ? [entity.id] : []
}

export function isOperationSource(entity: FinanceEntity, wallets: readonly Wallet[]) {
  if (entity.kind === 'expense') return false
  if (entity.kind === 'liability') return entity.status === 'active'
  return entity.kind !== 'walletCategory' || availableWallets(entity, wallets).length > 0
}

export function financialDrop(source: FinanceEntity, target: FinanceEntity, wallets: readonly Wallet[]) {
  const operation = operationForDrop(source, target)
  if (!operation || !isOperationSource(source, wallets) || (target.kind === 'liability' && target.status === 'closed')) return undefined
  const sourceWallets = availableWallets(source, wallets)
  const targetWallets = availableWallets(target, wallets)
  if (target.kind === 'walletCategory' && !targetWallets.length) return undefined
  if (sourceWallets.length && targetWallets.length && !sourceWallets.some((id) => targetWallets.some((other) => id !== other))) return undefined
  return operation
}

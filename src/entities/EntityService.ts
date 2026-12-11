import type { FinanceDb } from '../shared/db/financeDb'
import { isCalendarDate, today } from '../shared/lib/financeDates'
import { isId, newId } from '../shared/lib/ids'
import { money, parseAmount } from '../shared/lib/money'
import {
  RUB_ID, type Currency, type CustomField, type EntityInput, type EntityKind, type EntityRef,
  type FinanceEntity, type Liability, type Wallet,
} from '../shared/types/finance'
import { closeLiabilityBalance } from './LiabilityService'
import { balanceChange, capitalDelta, snapshot } from './TransactionService'

const TABLE_NAMES: Record<EntityKind, string> = {
  income: 'incomeCategories',
  expense: 'expenseCategories',
  walletCategory: 'walletCategories',
  wallet: 'wallets',
  liability: 'liabilities',
}

function tableFor(db: FinanceDb, kind: EntityKind) {
  return db.table<FinanceEntity, string>(TABLE_NAMES[kind])
}

function nextOrder(entities: readonly FinanceEntity[]): number {
  return entities.reduce((order, item) => Math.max(order, item.order + 1), 0)
}

async function rootWallets(db: FinanceDb) {
  const [wallets, categories] = await Promise.all([db.wallets.toArray(), db.walletCategories.toArray()])
  return [...categories, ...wallets.filter(wallet => !wallet.parentId)]
}

function siblings(db: FinanceDb, kind: EntityKind, parentId?: string): Promise<FinanceEntity[]> {
  if (kind === 'walletCategory' || (kind === 'wallet' && !parentId)) return rootWallets(db)
  if (kind === 'wallet' && parentId) return db.wallets.where('parentId').equals(parentId).toArray()
  return tableFor(db, kind).toArray()
}

function fieldValueValid(field: CustomField): boolean {
  if (field.type === 'boolean') return typeof field.value === 'boolean'
  if (typeof field.value !== 'string') return false
  if (!field.value.trim()) return true
  switch (field.type) {
    case 'date': return isCalendarDate(field.value)
    case 'number':
    case 'percent': return /^-?\d+(?:[.,]\d+)?$/.test(field.value.trim())
    case 'url': return /^https?:\/\/[^\s]+$/i.test(field.value.trim())
    case 'text':
    case 'textarea': return true
    default: return false
  }
}

export function normalizeCustomFields(fields: readonly CustomField[]): CustomField[] {
  const ids = new Set<string>()
  return fields.map(field => {
    const name = field.name.trim()
    if (!name || name.length > 80 || !isId(field.id) || ids.has(field.id) || !fieldValueValid(field)) throw new Error('Проверьте название и значение дополнительного поля.')
    ids.add(field.id)
    return { id: field.id, name, type: field.type, value: field.value }
  })
}

export function validateAppearance(input: Pick<FinanceEntity, 'name' | 'icon' | 'color'>): void {
  if (!input.name.trim() || input.name.length > 80) throw new Error('Укажите название длиной до 80 символов.')
  if (!input.icon.trim() || input.icon.length > 80) throw new Error('Выберите пиктограмму.')
  if (!/^#[a-f0-9]{6}$/i.test(input.color)) throw new Error('Укажите цвет в формате #RRGGBB.')
}

async function requiredCurrency(db: FinanceDb, id: string): Promise<Currency> {
  const currency = await db.currencies.get(id)
  if (!currency) throw new Error('Валюта не найдена.')
  return currency
}

async function ensureParent(db: FinanceDb, parentId?: string): Promise<void> {
  if (parentId && !await db.walletCategories.get(parentId)) throw new Error('Категория кошельков не найдена.')
}

async function trackAccountEdit(db: FinanceDb, entity: Wallet | Liability, currency: Currency, previous?: Wallet | Liability): Promise<void> {
  if (previous?.currencyId === entity.currencyId || (previous?.kind === 'liability' && previous.status === 'closed')) return
  const beforeCurrency = previous && await requiredCurrency(db, previous.currencyId)
  const change = balanceChange({ ...entity, balance: previous?.balance ?? '0' }, money(entity.balance), currency, beforeCurrency)
  const type = entity.kind === 'liability' ? 'liabilityAdjustment' : previous ? 'adjustment' : 'assetCreation'
  await db.transactions.add({
    id: newId(), type, target: snapshot(entity), date: today(), createdAt: entity.updatedAt, comment: entity.comment,
    ...(previous ? {} : { credit: { amount: entity.balance, currency } }),
    changes: [change], capitalDelta: capitalDelta([change]),
  })
}

export async function saveEntity(db: FinanceDb, input: EntityInput): Promise<FinanceEntity> {
  validateAppearance({ ...input, name: input.name.trim() })

  return db.transaction('rw', db.tables, async () => {
    const table = tableFor(db, input.kind)
    const existing = input.id ? await table.get(input.id) : undefined
    if (input.id && !existing) throw new Error('Элемент не найден.')

    const parentId = input.kind === 'wallet' ? input.parentId || undefined : undefined
    await ensureParent(db, parentId)
    const keepOrder = existing && (existing.kind !== 'wallet' || existing.parentId === parentId)
    const timestamp = new Date().toISOString()
    const base = {
      id: existing?.id ?? newId(),
      name: input.name.trim(),
      icon: input.icon.trim(),
      color: input.color,
      comment: input.comment.trim(),
      order: existing && keepOrder ? existing.order : nextOrder(await siblings(db, input.kind, parentId)),
      createdAt: existing?.createdAt ?? timestamp,
      updatedAt: timestamp,
    }

    let entity: FinanceEntity
    if (input.kind === 'wallet' || input.kind === 'liability') {
      const previous = existing?.kind === 'wallet' || existing?.kind === 'liability' ? existing : undefined
      const currency = await requiredCurrency(db, input.currencyId ?? previous?.currencyId ?? RUB_ID)
      const balance = parseAmount(previous?.balance ?? input.balance ?? '0', currency.decimals).toFixed()
      const customFields = normalizeCustomFields(input.customFields ?? previous?.customFields ?? [])

      if (input.kind === 'wallet') {
        entity = { ...base, kind: 'wallet', balance, currencyId: currency.id, parentId, customFields }
      } else {
        const original = input.initialAmount ?? (previous?.kind === 'liability' ? previous.initialAmount : undefined)
        const initialAmount = original?.trim() ? parseAmount(original, currency.decimals).toFixed() : undefined
        const status = previous?.kind === 'liability' ? previous.status : 'active'
        entity = { ...base, kind: 'liability', balance, currencyId: currency.id, initialAmount, status, customFields }
      }

      await trackAccountEdit(db, entity, currency, previous)
    } else {
      entity = { ...base, kind: input.kind }
    }

    await table.put(entity)
    return entity
  })
}

export async function removeEntity(db: FinanceDb, ref: EntityRef): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    if (ref.kind === 'walletCategory') {
      const children = await db.wallets.where('parentId').equals(ref.id).sortBy('order')
      let order = nextOrder(await rootWallets(db))
      const updatedAt = new Date().toISOString()
      for (const child of children) {
        await db.wallets.update(child.id, { parentId: undefined, order: order++, updatedAt })
      }
    }
    await tableFor(db, ref.kind).delete(ref.id)
  })
}

export async function closeLiability(db: FinanceDb, id: string): Promise<void> {
  await db.transaction('rw', [db.liabilities, db.currencies, db.transactions], async () => {
    const existing = await db.liabilities.get(id)
    if (!existing) throw new Error('Обязательство не найдено.')
    const liability = closeLiabilityBalance(existing, new Date().toISOString())
    const currency = await requiredCurrency(db, existing.currencyId)
    const change = balanceChange(existing, money(0), currency)
    await db.liabilities.put(liability)
    await db.transactions.add({
      id: newId(), type: 'liabilityAdjustment', target: snapshot(liability), date: today(), createdAt: liability.updatedAt, comment: 'Обязательство закрыто',
      debit: { amount: existing.balance, currency }, changes: [change], capitalDelta: capitalDelta([change]),
    })
  })
}

export async function moveWallet(db: FinanceDb, id: string, parentId?: string): Promise<void> {
  await db.transaction('rw', [db.wallets, db.walletCategories], async () => {
    const wallet = await db.wallets.get(id)
    if (!wallet) throw new Error('Кошелёк не найден.')
    if (wallet.parentId === parentId) return
    await ensureParent(db, parentId)
    const order = nextOrder(await siblings(db, 'wallet', parentId))
    await db.wallets.update(id, { parentId, order, updatedAt: new Date().toISOString() })
  })
}

export async function reorder(db: FinanceDb, source: EntityRef, target: EntityRef): Promise<void> {
  if (source.id === target.id && source.kind === target.kind) return

  await db.transaction('rw', db.tables, async () => {
    const sourceEntity = await tableFor(db, source.kind).get(source.id)
    if (!sourceEntity) throw new Error('Элемент не найден.')
    const parentId = sourceEntity.kind === 'wallet' ? sourceEntity.parentId : undefined
    const items = await siblings(db, sourceEntity.kind, parentId)
    items.sort((left, right) => left.order - right.order || left.name.localeCompare(right.name, 'ru'))

    const origin = items.findIndex(item => item.id === source.id && item.kind === source.kind)
    const destination = items.findIndex(item => item.id === target.id && item.kind === target.kind)
    if (destination < 0) throw new Error('Порядок можно изменить только внутри одной группы.')
    items.splice(origin, 1)
    items.splice(destination, 0, sourceEntity)

    const updatedAt = new Date().toISOString()
    for (const [order, entity] of items.entries()) {
      if (order !== entity.order) await tableFor(db, entity.kind).update(entity.id, { order, updatedAt })
    }
  })
}

import {
  ArrowDownLeft, ArrowLeftRight, ArrowUpRight, BadgeDollarSign, Banknote, Bitcoin,
  Briefcase, Building2, Bus, Car, CircleDollarSign, Coffee, Coins, CreditCard,
  Ellipsis, Film, Fuel, Gamepad2, Gem, Gift, GraduationCap, HandCoins,
  HeartPulse, House, Landmark, Laptop, Layers, Lightbulb, Lock, Music,
  PawPrint, PiggyBank, Plane, Plus, Receipt, Shield, Shirt, ShoppingBag,
  ShoppingBasket, ShoppingCart, Smartphone, TrendingUp, Utensils, Wallet,
} from 'lucide-vue-next'

export const iconCatalog = [
  { key: 'briefcase', label: 'Работа зарплата', component: Briefcase },
  { key: 'laptop', label: 'Подработка фриланс', component: Laptop },
  { key: 'gift', label: 'Подарок', component: Gift },
  { key: 'trending-up', label: 'Проценты инвестиции', component: TrendingUp },
  { key: 'arrow-down-left', label: 'Поступление доход возврат', component: ArrowDownLeft },
  { key: 'arrow-up-right', label: 'Расход списание', component: ArrowUpRight },
  { key: 'arrow-left-right', label: 'Перевод обмен', component: ArrowLeftRight },
  { key: 'wallet', label: 'Кошелёк кошелек', component: Wallet },
  { key: 'banknote', label: 'Наличные деньги', component: Banknote },
  { key: 'credit-card', label: 'Банковская карта', component: CreditCard },
  { key: 'coins', label: 'Монеты накопления', component: Coins },
  { key: 'piggy-bank', label: 'Копилка сбережения', component: PiggyBank },
  { key: 'landmark', label: 'Банк вклад', component: Landmark },
  { key: 'bitcoin', label: 'Биткоин криптовалюта', component: Bitcoin },
  { key: 'gem', label: 'Драгоценности золото', component: Gem },
  { key: 'circle-dollar-sign', label: 'Валюта доллар', component: CircleDollarSign },
  { key: 'badge-dollar-sign', label: 'Валюта деньги', component: BadgeDollarSign },
  { key: 'layers', label: 'Группа категория', component: Layers },
  { key: 'lock', label: 'Холодное хранение', component: Lock },
  { key: 'shopping-basket', label: 'Продукты корзина', component: ShoppingBasket },
  { key: 'shopping-cart', label: 'Продукты магазин', component: ShoppingCart },
  { key: 'shopping-bag', label: 'Покупки пакет', component: ShoppingBag },
  { key: 'house', label: 'Дом ипотека', component: House },
  { key: 'building-2', label: 'Здание квартира', component: Building2 },
  { key: 'car', label: 'Машина автомобиль', component: Car },
  { key: 'bus', label: 'Транспорт автобус', component: Bus },
  { key: 'fuel', label: 'Топливо бензин', component: Fuel },
  { key: 'lightbulb', label: 'Коммунальные услуги электричество', component: Lightbulb },
  { key: 'health', label: 'Здоровье медицина', component: HeartPulse },
  { key: 'shirt', label: 'Одежда', component: Shirt },
  { key: 'utensils', label: 'Еда ресторан', component: Utensils },
  { key: 'coffee', label: 'Кофе кафе', component: Coffee },
  { key: 'film', label: 'Кино развлечения', component: Film },
  { key: 'gamepad-2', label: 'Игры развлечения', component: Gamepad2 },
  { key: 'music', label: 'Музыка', component: Music },
  { key: 'plane', label: 'Путешествия самолёт', component: Plane },
  { key: 'smartphone', label: 'Телефон связь', component: Smartphone },
  { key: 'paw-print', label: 'Животные питомцы', component: PawPrint },
  { key: 'graduation-cap', label: 'Учёба образование', component: GraduationCap },
  { key: 'hand-coins', label: 'Долг заём обязательство', component: HandCoins },
  { key: 'receipt', label: 'Чек оплата рассрочка', component: Receipt },
  { key: 'shield', label: 'Страхование', component: Shield },
  { key: 'ellipsis', label: 'Прочее другое', component: Ellipsis },
] as const

const aliases = {
  'banknotes': Banknote, 'building': Building2, 'dollar-sign': CircleDollarSign,
  'folder': Layers, 'heart-pulse': HeartPulse, 'home': House, 'plus': Plus,
} as const

export function resolveIcon(key: string) {
  const alias = Object.prototype.hasOwnProperty.call(aliases, key)
    ? aliases[key as keyof typeof aliases]
    : undefined
  return iconCatalog.find((icon) => icon.key === key)?.component
    ?? alias ?? Wallet
}

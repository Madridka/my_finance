<script setup lang="ts">
import { Landmark, Wallet, WalletCards } from 'lucide-vue-next'
import { formatMoney } from '../shared/lib/format'

defineProps<{ assets: string; liabilities: string; net: string; hidden: boolean }>()
</script>

<template>
  <section class="capital-summary" aria-labelledby="capital-heading">
    <div class="capital-net">
      <div class="capital-caption"><span class="capital-caption-icon"><WalletCards :size="17" /></span><h2 id="capital-heading">Чистый капитал</h2></div>
      <strong class="capital-value" :aria-label="hidden ? 'Сумма скрыта' : undefined">{{ formatMoney(net, undefined, hidden) }}</strong>
      <span class="capital-note">Текущая стоимость в рублях</span>
    </div>
    <dl class="capital-parts">
      <div class="capital-part">
        <span class="capital-part-icon asset-tone"><Wallet :size="19" aria-hidden="true" /></span>
        <div><dt>Кошельки и активы</dt><dd>{{ formatMoney(assets, undefined, hidden) }}</dd></div>
      </div>
      <div class="capital-part">
        <span class="capital-part-icon liability-tone"><Landmark :size="19" aria-hidden="true" /></span>
        <div><dt>Обязательства</dt><dd>{{ formatMoney(liabilities, undefined, hidden) }}</dd></div>
      </div>
    </dl>
  </section>
</template>

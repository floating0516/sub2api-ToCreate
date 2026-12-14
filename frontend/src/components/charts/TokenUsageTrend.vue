<template>
  <section class="token-breakdown">
    <header>
      <h3 v-if="!compact">{{ t('admin.dashboard.tokenUsageTrend') }}</h3>
      <div role="group" :aria-label="t('admin.dashboard.tokenUsageTrend')">
        <button v-for="item in options" :key="item.id" type="button" :aria-pressed="mode === item.id"
          @click="mode = item.id">{{ item.label }}</button>
      </div>
    </header>
    <TrendExplorer :key="mode" :labels="trendData.map(point => point.date)" :series="series"
      :loading="loading" :unit="mode" :title="options.find(o => o.id === mode)!.label"
      :initial-view="mode === 'tokens' ? 'columns' : mode === 'percent' ? 'area' : 'trend'" />
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { TrendDataPoint } from '@/types'
import TrendExplorer from '@/components/user/dashboard/TrendExplorer.vue'
import { dashboardModelTrendPalette as palette } from '@/components/user/dashboard/dashboardActivityTheme'

const props = defineProps<{ trendData: TrendDataPoint[]; loading?: boolean; compact?: boolean }>()
const { t } = useI18n()
const mode = ref<'tokens' | 'percent' | 'usd'>('tokens')
const options = computed(() => [
  { id: 'tokens', label: t('admin.dashboard.tokens') },
  { id: 'percent', label: t('dashboard.charts.hitRate') },
  { id: 'usd', label: t('dashboard.charts.cost') }
] as const)

const series = computed(() => {
  const line = (name: string, index: number, value: (p: TrendDataPoint) => number) => ({
    label: t(name), color: palette[index], values: props.trendData.map(value)
  })
  if (mode.value === 'percent') return [line('dashboard.charts.hitRate', 1, p => {
    const total = p.input_tokens + p.cache_creation_tokens + p.cache_read_tokens
    return total ? p.cache_read_tokens * 100 / total : 0
  })]
  if (mode.value === 'usd') return [
    line('admin.dashboard.actual', 0, p => p.actual_cost),
    line('admin.dashboard.standard', 3, p => p.cost)
  ]
  return [
    line('dashboard.overview.inputTokens', 0, p => p.input_tokens),
    line('dashboard.overview.outputTokens', 1, p => p.output_tokens),
    line('usage.cacheCreationTokensLabel', 2, p => p.cache_creation_tokens),
    line('usage.cacheReadTokensLabel', 3, p => p.cache_read_tokens)
  ]
})
</script>

<style scoped>
.token-breakdown { min-width:0; padding-block:12px; }
header { display:flex; align-items:center; flex-wrap:wrap; justify-content:space-between; gap:8px; }
h3 { font-weight:600; font-size:14px; }
header div { display:flex; flex-wrap:wrap; gap:3px; background:var(--card); padding:3px; border-radius:7px; }
button { font-size:12px; padding:4px 10px; color:var(--subtle); border-radius:5px; }
button[aria-pressed=true] { background:var(--surface); color:var(--fg); box-shadow:0 0 0 1px var(--border); }
</style>

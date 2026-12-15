<template>
  <div class="trend-host">
  <div class="trend-explorer">
    <div class="trend-plot">
      <div class="trend-modes" role="group" :aria-label="t('dashboard.tokenUsageTrend')">
        <button v-for="mode in availableModes" :key="mode" type="button" :aria-pressed="view === mode" @click="view = mode">
          {{ t('dashboard.overview.' + mode) }}
        </button>
        <label v-if="view === 'trend' && series.length > 1 && unit === 'tokens'" class="trend-extra">
          <input v-model="showTotal" type="checkbox" />{{ t('dashboard.charts.total') }}
        </label>
        <select v-if="hidden.size && unit === 'tokens'" v-model="basis" :aria-label="t('dashboard.overview.share')" class="trend-basis">
          <option value="all">{{ t('dashboard.charts.ofAll') }}</option>
          <option value="selected">{{ t('dashboard.charts.ofSelection') }}</option>
        </select>
        <span v-if="visibleTotal && (unit === 'tokens' || (unit === 'usd' && searchable))" class="trend-total"
          :title="unit === 'tokens' ? formatTokenCount(visibleTotal, 'exact') : undefined">
          {{ unit === 'usd' ? '$' + visibleTotal.toFixed(2) : formatTokenCount(visibleTotal) }}
        </span>
      </div>
      <DashboardTrendChart :labels="labels" :series="plotted" :loading="loading" :share="view === 'share'"
        :variant="view === 'share' ? 'trend' : view" :denominator="totals" :unit="unit" />
    </div>
    <aside class="trend-key">
      <header>
        <strong>{{ title }}</strong>
        <span class="font-mono">{{ visible.length }}/{{ series.length }}</span>
        <button type="button" :disabled="!hidden.size" :title="t('common.reset')" :aria-label="t('common.reset')" @click="hidden.clear()">
          <Icon name="refresh" size="sm" />
        </button>
      </header>
      <input v-if="searchable" v-model="query" type="search" class="trend-search" :placeholder="t('dashboard.charts.filter')" />
      <ol v-if="rows.length">
        <li v-for="(row, index) in filtered" :key="row.label">
          <label :title="row.label + ' · ' + (unit === 'tokens' ? formatTokenCount(row.total, 'exact') : row.total.toLocaleString())">
            <span class="dashboard-legend-rank sr-only">{{ index + 1 }}</span>
            <input type="checkbox" :checked="!hidden.has(row.label)" :style="{ accentColor: row.color }"
              :disabled="visible.length === 1 && !hidden.has(row.label)" @change="toggle(row.label)" />
            <span class="truncate">{{ row.label }}</span>
            <span v-if="unit === 'tokens'" class="trend-share">{{ hidden.has(row.label) || !denominator ? '-' : (row.total / denominator * 100).toFixed(1) + '%' }}</span>
            <span v-else-if="unit === 'usd'" class="trend-share">${{ row.total.toFixed(2) }}</span>
            <i :style="{ background: row.color }" />
          </label>
        </li>
      </ol>
      <p v-else class="text-[var(--muted)]">{{ loading ? t('common.loading') : t('common.noData') }}</p>
    </aside>
  </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '@/components/icons/Icon.vue'
import { formatTokenCount } from '@/utils/tokenCount'
import DashboardTrendChart, { type DashboardTrendSeries } from './DashboardTrendChart.vue'

const props = withDefaults(defineProps<{
  labels: string[]; series: DashboardTrendSeries[]; loading?: boolean; title: string
  unit?: 'tokens' | 'percent' | 'usd'; searchable?: boolean; initialCount?: number
  initialView?: 'trend' | 'area' | 'columns'
}>(), { unit: 'tokens' })
const { t } = useI18n()
type View = 'trend' | 'area' | 'columns' | 'share'
const view = ref<View>(props.initialView ?? 'trend')
const showTotal = ref(false)
const basis = ref<'all' | 'selected'>('all')
const query = ref('')
const availableModes = computed<View[]>(() => {
  if (props.unit === 'usd') return ['trend', 'columns']
  if (props.unit === 'percent') return ['trend', 'area']
  return props.series.length > 1 ? ['trend', 'area', 'columns', 'share'] : ['trend', 'area', 'columns']
})
const hidden = ref(new Set<string>())
const rows = computed(() => props.series.map(row => ({
  ...row, total: row.total ?? row.values.reduce((sum, value) => sum + value, 0)
})))
const visible = computed(() => rows.value.filter(row => !hidden.value.has(row.label)))
const visibleTotal = computed(() => visible.value.reduce((sum, row) => sum + row.total, 0))

const filtered = computed(() => rows.value.filter(row => row.label.toLowerCase().includes(query.value.trim().toLowerCase())))
const base = computed(() => basis.value === 'all' ? rows.value : visible.value)
const denominator = computed(() => base.value.reduce((sum, row) => sum + row.total, 0))

const totals = computed(() => props.labels.map((_, i) => base.value.reduce((sum, row) => sum + (row.values[i] ?? 0), 0)))
const plotted = computed(() => {
  if (view.value !== 'trend' || !showTotal.value || props.unit !== 'tokens' || visible.value.length < 2) return visible.value
  return [...visible.value, { label: t('dashboard.charts.total'), color: '#8b929c',
    values: props.labels.map((_, i) => visible.value.reduce((sum, row) => sum + row.values[i], 0)) }]
})

watch(availableModes, modes => {
  if (!props.loading && !modes.includes(view.value)) view.value = 'trend'
})
watch(() => props.series.map(row => row.label), (labels, previous) => {
  if (props.initialCount && labels.join('\n') !== previous?.join('\n')) {
    hidden.value = new Set(labels.slice(props.initialCount))
    query.value = ''
  }
  for (const label of hidden.value) if (!labels.includes(label)) hidden.value.delete(label)
  if (!visible.value.length) hidden.value.clear()
}, { immediate: true })

function toggle(label: string) {
  if (hidden.value.has(label)) hidden.value.delete(label)
  else if (visible.value.length > 1) hidden.value.add(label)
}
</script>

<style scoped>
.trend-host { container-type:inline-size; min-width:0; }
.trend-explorer {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(208px, 22%);
  gap: 22px;
  margin-top: 18px;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.trend-plot { min-width: 0; }
.trend-plot :deep(.dashboard-trend-stage) { height: clamp(290px, 38vh, 420px); min-height: 0; }
.trend-modes, .trend-key header, .trend-key label { display: flex; align-items: center; gap: 10px; }
.trend-extra { display:flex; align-items:center; gap:5px; color:var(--subtle); accent-color:var(--accent); }
.trend-basis, .trend-search { min-width:0; color:var(--fg); background:var(--surface); border:1px solid var(--border); border-radius:6px; padding:4px 6px; font-size:12px; }
.trend-search { width:100%; margin-bottom:6px; }
.trend-modes { flex-wrap:wrap; gap: 12px; margin-bottom: 8px; }
.trend-modes button { color: var(--subtle); padding-block: 5px; border-bottom: 2px solid transparent; }
.trend-modes button[aria-pressed=true] { color: var(--fg); border-color: var(--accent); }
.trend-total, .trend-share { margin-left: auto; font-family: ui-monospace, monospace; color: var(--subtle); white-space: nowrap; }
.trend-key { min-width: 0; padding-left: 18px; border-left: 1px solid var(--border); }
.trend-key header { color: var(--muted); margin-bottom: 8px; }
.trend-key strong { color: var(--fg); font-weight: 600; font-size: 14px; }
.trend-key button { margin-left: auto; padding: 7px; color: var(--fg); }
.trend-key button:disabled { opacity: .35; }
.trend-key ol { max-height: clamp(290px, 38vh, 420px); overflow-y: auto; }
.trend-key label { cursor: pointer; gap: 8px; min-height: 34px; padding-right: 3px; }
.trend-key label:hover { background: var(--card); }
.trend-key label:has(input:not(:checked)) { color: var(--muted); }
.trend-key input[type=checkbox] { width: 13px; height: 13px; flex: none; }
.trend-key i { flex: none; height: 7px; width: 7px; border-radius: 50%; }
@container (max-width: 680px) {
  .trend-explorer { grid-template-columns: minmax(0, 1fr); gap: 10px; }
  .trend-plot :deep(.dashboard-trend-stage) { height: 240px; }
  .trend-key { padding: 10px 0 0; border-left: 0; border-top: 1px solid var(--border); }
  .trend-key ol { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 230px), 1fr)); column-gap: 22px; max-height: 200px; }
  .trend-key li { min-width: 0; }
}
</style>

<template>
  <div class="composition">
    <div class="composition-layout">
      <div v-if="total > 0" class="composition-summary">
        <div class="composition-ring" :title="focused?.name ?? (money ? formatValue(total) : formatTokenCount(total, 'exact'))">
          <VChart class="ring-plot" :option="option" autoresize
            @mouseover="pick" @click="pick" @globalout="active = -1" @mouseout="active = -1" />
          <div class="ring-label">
            <span>{{ focused?.name ?? (money ? t('admin.dashboard.actual') : t('dashboard.charts.total')) }}</span>
            <strong>{{ focused ? percentage(focused.value) : formatValue(total) }}</strong>
            <small v-if="focused">{{ formatValue(focused.value) }}</small>
          </div>
        </div>
        <ol class="composition-legend">
          <li v-for="(item, i) in slices.slice(0, 3)" :key="i" :title="item.name"
            @mouseenter="active = i" @mouseleave="active = -1">
            <i :style="{ background: item.color }" />
            <span>{{ item.name }}</span><b>{{ percentage(item.value) }}</b>
          </li>
        </ol>
      </div>
      <div class="composition-details">
        <slot :highlight="highlight" :active="active" :color="color" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { formatTokenCount } from '@/utils/tokenCount'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { use, type ECElementEvent } from 'echarts/core'
import { PieChart } from 'echarts/charts'
import { CanvasRenderer } from 'echarts/renderers'
import type { EChartsOption } from 'echarts'
import VChart from 'vue-echarts'
import { formatCompactNumber } from '@/utils/format'
import { dashboardModelTrendPalette as palette } from '@/components/user/dashboard/dashboardActivityTheme'

use([PieChart, CanvasRenderer])

interface Slice {
  name: string
  value: number
  color?: string
}

const props = defineProps<{ items: Slice[]; money?: boolean }>()
const { t } = useI18n()
const active = ref(-1)
const total = computed(() => props.items.reduce((sum, item) => sum + item.value, 0))
const color = (i: number) => props.items[i]?.color ?? palette[i] ?? '#98989a'
const slices = computed(() => {
  const head = props.items.slice(0, palette.length).map((item, i) => ({ ...item, color: color(i) }))
  const tail = props.items.slice(palette.length)
  // The personal dashboard already returns named tail and archive buckets.
  if (tail.length && tail.every(item => item.color)) {
    return [...head, ...tail.map((item, i) => ({ ...item, color: color(i + head.length) }))]
  }
  if (tail.length) head.push({
    name: t('dashboard.charts.others'),
    value: tail.reduce((sum, item) => sum + item.value, 0),
    color: color(palette.length)
  })
  return head
})
const focused = computed(() => slices.value[active.value])
const highlight = (index: number) => { active.value = Math.min(index, slices.value.length - 1) }
const pick = (event: ECElementEvent) => { active.value = event.dataIndex ?? -1 }
const percentage = (value: number) => (value * 100 / total.value).toFixed(1) + '%'
const formatValue = (value: number) => props.money
  ? '$' + (value >= 1000 ? formatCompactNumber(value) : value.toFixed(2))
  : formatTokenCount(value)
watch(() => props.items, () => { active.value = -1 })

const option = computed<EChartsOption>(() => ({
  animationDuration: 160,
  animationDurationUpdate: 100,
  series: [{
    type: 'pie',
    radius: ['69%', '94%'],
    label: { show: false },
    labelLine: { show: false },
    stillShowZeroSum: false,
    emphasis: { scale: false },
    data: slices.value.map((item, i) => ({
      name: item.name,
      value: item.value,
      itemStyle: {
        color: item.color,
        opacity: active.value < 0 || active.value === i ? 1 : 0.32
      }
    }))
  }]
}))
</script>

<style scoped>
.composition { container-type:inline-size; min-width:0; }
.composition-layout { display:flex; align-items:center; gap:28px; }
.composition-summary { display:flex; align-items:center; gap:16px; }
.composition-details { min-width:0; flex:1; }
.composition-ring { width:184px; aspect-ratio:1; position:relative; flex:none; }
.ring-plot { width:100%; height:100%; }
.ring-label { position:absolute; inset:18%; pointer-events:none; display:flex; flex-direction:column; align-items:center; justify-content:center; }
.ring-label strong { font:600 16px/1.25 ui-monospace,monospace; color:var(--fg); text-align:center; }
.ring-label span, .ring-label small { max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:11px; color:var(--subtle); }
.ring-label small { white-space: normal; text-align:center; }
.composition-legend { display:none; }
@container (max-width:750px) {
  .composition-layout { display:block; }
  .composition-summary { margin:8px auto 14px; max-width:440px; }
  .composition-ring { width:124px; }
  .ring-label strong { font-size:14px; }
  .composition-legend { display:grid; flex:1; min-width:0; gap:9px; font-size:12px; }
  .composition-legend li { display:grid; gap:7px; align-items:center; grid-template-columns:7px minmax(0,1fr) auto; }
  .composition-legend i { width:7px; height:7px; border-radius:50%; }
  .composition-legend span { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .composition-legend b { font:11px ui-monospace,monospace; color:var(--subtle); }
}
@container (max-width:310px) {
  .composition-summary { gap:8px; }
  .composition-ring { width:112px; }
}
</style>

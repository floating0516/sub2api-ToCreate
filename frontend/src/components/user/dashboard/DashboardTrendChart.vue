<template>
  <div class="dashboard-trend-stage">
    <div v-if="loading" class="dashboard-chart-loading">
      <LoadingSpinner size="md" />
    </div>
    <VChart
      v-if="hasData"
      ref="chart"
      :key="String(isDark) + ':' + String(share) + ':' + variant"
      class="dashboard-echart"
      :option="chartOption"
      :update-options="updateOptions"
      :autoresize="{ throttle: 80 }"
      @mousemove="showShareTooltip"
      @click="showShareTooltip"
      @mouseout="hideShareTooltip"
      @globalout="hideShareTooltip"
    />
    <div v-else-if="!loading" class="dashboard-chart-empty">
      {{ t('dashboard.noDataAvailable') }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { format, use, type ECElementEvent } from 'echarts/core'
import { formatCompactNumber } from '@/utils/format'
import { BarChart, LineChart, type BarSeriesOption, type LineSeriesOption } from 'echarts/charts'
import {
  AriaComponent,
  GridComponent,
  TooltipComponent
} from 'echarts/components'
import { UniversalTransition } from 'echarts/features'
import { CanvasRenderer } from 'echarts/renderers'
import type { EChartsOption, TooltipComponentFormatterCallbackParams } from 'echarts'
import VChart from 'vue-echarts'
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'
import { activityAxisColor, trendSmoothness } from '@/components/user/dashboard/dashboardActivityTheme'

use([
  CanvasRenderer,
  BarChart,
  LineChart,
  GridComponent,
  TooltipComponent,
  AriaComponent,
  UniversalTransition
])

export interface DashboardTrendSeries {
  label: string
  color: string
  values: number[]
  total?: number
}

const props = defineProps<{
  labels: string[]
  series: DashboardTrendSeries[]
  loading?: boolean
  share?: boolean
  variant?: 'trend' | 'area' | 'columns'
  denominator?: number[]
  unit?: 'percent' | 'usd' | 'tokens'
}>()

const { t } = useI18n()
const chart = shallowRef<InstanceType<typeof VChart> | null>(null)
const isDark = ref(document.documentElement.classList.contains('dark'))
const updateOptions = {
  notMerge: false,
  lazyUpdate: false,
  replaceMerge: ['series', 'xAxis', 'yAxis']
}
let themeObserver: MutationObserver | null = null

const hasData = computed(() => props.series.some(item => item.values.some(value =>
  props.unit === 'percent' || props.unit === 'usd' ? Number.isFinite(value) : value > 0
)))

const formatTokens = (value: number): string => props.unit === 'percent' ? value.toFixed(1) + '%'
  : props.unit === 'usd' ? '$' + value.toFixed(2) : formatCompactNumber(Math.round(value))

type DashboardTooltipParam = {
  axisValue?: string | number
  axisValueLabel?: string
  marker?: string
  seriesName?: string
  value?: unknown
}

const tooltipValue = (value: unknown): number => {
  if (Array.isArray(value)) return Number(value.at(-1) ?? 0)
  return Number(value ?? 0)
}

const escapeTooltipText = (value: unknown): string => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;')

const formatTrendTooltip = (params: TooltipComponentFormatterCallbackParams): string => {
  const points = (Array.isArray(params) ? params : [params]) as DashboardTooltipParam[]
  const sortedPoints = points
    .map((point, index) => ({ point, index, value: tooltipValue(point.value) }))
    .sort((left, right) => right.value - left.value || left.index - right.index)

  const heading = sortedPoints[0]?.point.axisValueLabel ?? sortedPoints[0]?.point.axisValue ?? ''
  const rows = sortedPoints.map(({ point, value }) => {
    const marker = point.marker ?? ''
    const label = escapeTooltipText(point.seriesName)
    return `${marker}${label} <strong>${props.unit === 'percent' || props.unit === 'usd' ? formatTokens(value) : value.toLocaleString()}</strong>`
  })

  return [escapeTooltipText(heading), ...rows].join('<br/>')
}

const chartSeries = computed(() => {
  if (!props.share) return props.series
  const totals = props.denominator ?? props.labels.map((_, i) => props.series.reduce((sum, row) => sum + (row.values[i] || 0), 0))
  return props.series.map((item) => ({
    ...item,
    values: item.values.map((value, i) => totals[i] ? value * 100 / totals[i] : null)
  }))
})

const hideShareTooltip = () => {
  if (props.share) chart.value?.dispatchAction({ type: 'hideTip' })
}

const showShareTooltip = ({ seriesName, event }: ECElementEvent) => {
  if (!props.share || !chart.value || !event) return
  // Area events identify the band, but unlike symbols they have no dataIndex.
  const { offsetX: x, offsetY: y } = event
  const index = chart.value.convertFromPixel({ xAxisIndex: 0 }, x)
  const band = chartSeries.value.find((item) => item.label === seriesName)
  const value = band?.values[index]
  if (!band || value == null || props.labels[index] == null) return hideShareTooltip()

  const heading = escapeTooltipText(props.labels[index])
  const marker = format.getTooltipMarker(band.color)
  const label = escapeTooltipText(band.label)
  chart.value.dispatchAction({
    type: 'showTip', x, y,
    tooltip: { formatter: () => `${heading}<br/>${marker}${label} <strong>${value.toFixed(1)}%</strong> · ${props.series.find(item => item.label === band.label)?.values[index]?.toLocaleString() ?? ''}` }
  })
}

watch(chartSeries, hideShareTooltip)

const hexToRgba = (color: string, opacity: number): string => {
  const hex = color.replace('#', '')
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) return color
  const red = Number.parseInt(hex.slice(0, 2), 16)
  const green = Number.parseInt(hex.slice(2, 4), 16)
  const blue = Number.parseInt(hex.slice(4, 6), 16)
  return `rgba(${red}, ${green}, ${blue}, ${opacity})`
}

const chartOption = computed<EChartsOption>(() => {
  const dark = isDark.value
  const axisColor = activityAxisColor(dark)
  const gridColor = dark ? 'rgba(240, 238, 230, 0.14)' : 'rgba(42, 47, 40, 0.12)'
  const tooltipBackground = dark ? '#212226' : '#fffefb'
  const tooltipBorder = dark ? 'rgba(240, 238, 230, 0.12)' : 'rgba(42, 47, 40, 0.12)'
  const tooltipText = axisColor
  const tooltipTitle = dark ? '#f1eee7' : '#3e413b'
  const chartSurface = 'transparent'
  const columns = !props.share && props.variant === 'columns'
  const area = !props.share && props.variant === 'area'
  const stacked = (area || columns) && props.unit !== 'usd'
  const showSymbols = props.labels.length <= 7 && !area

  return {
    backgroundColor: chartSurface,
    animation: true,
    animationThreshold: 2000,
    animationDuration: 160,
    animationDurationUpdate: 160,
    animationEasing: 'cubicOut',
    animationEasingUpdate: 'cubicOut',
    textStyle: {
      color: axisColor,
      fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    },
    aria: {
      enabled: true,
      decal: { show: false }
    },
    grid: {
      top: 18,
      right: 21,
      bottom: 8,
      left: 8,
      containLabel: true
    },
    tooltip: {
      ...(props.share
        ? { trigger: 'item' as const, triggerOn: 'none' as const }
        : { trigger: 'axis' as const, formatter: formatTrendTooltip }),
      confine: true,
      backgroundColor: tooltipBackground,
      borderColor: tooltipBorder,
      borderWidth: 1,
      padding: [10, 12],
      transitionDuration: 0.14,
      textStyle: {
        color: tooltipText,
        fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        fontSize: 12
      },
      axisPointer: {
        type: columns ? 'shadow' : 'line',
        shadowStyle: { color: dark ? 'rgba(255,255,255,.06)' : 'rgba(20,20,19,.04)' },
        lineStyle: {
          color: dark ? 'rgba(227, 180, 143, 0.45)' : 'rgba(170, 113, 73, 0.35)',
          width: 1,
          type: 'dashed'
        }
      },
      extraCssText: `max-width: calc(100% - 24px); white-space: normal; overflow-wrap: anywhere; border-radius: 8px; box-shadow: 0 10px 28px rgba(17, 24, 39, ${dark ? '0.24' : '0.10'}); color: ${tooltipTitle};`
    },
    xAxis: {
      type: 'category',
      boundaryGap: columns,
      data: props.labels,
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: { show: false },
      axisLabel: {
        color: axisColor,
        fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        fontSize: 11,
        hideOverlap: true,
        margin: 14
      }
    },
    yAxis: {
      type: 'value',
      min: 0,
      max: props.share || props.unit === 'percent' ? 100 : undefined,
      interval: props.share ? 25 : undefined,
      splitNumber: 4,
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: {
        color: axisColor,
        fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        fontSize: 11,
        margin: 12,
        formatter: (value: number) => props.share || props.unit === 'percent' ? value + '%' : formatTokens(value)
      },
      splitLine: {
        show: true,
        lineStyle: {
          color: gridColor,
          width: 1,
          type: 'dashed'
        }
      }
    },
    series: chartSeries.value.map<BarSeriesOption | LineSeriesOption>((item, index) => columns ? {
      id: `dashboard-bars-${item.label}`,
      name: item.label,
      type: 'bar' as const,
      data: props.series[index].values,
      stack: stacked ? 'usage' : undefined,
      barMaxWidth: 36,
      barCategoryGap: '24%',
      itemStyle: {
        color: item.color,
        borderRadius: !stacked || index === chartSeries.value.length - 1 ? [3, 3, 0, 0] as [number, number, number, number] : 0
      },
      emphasis: { focus: 'series' as const }
    } : ({
      id: `dashboard-series-${item.label}`,
      name: item.label,
      type: 'line' as const,
      stack: props.share ? 'share' : stacked ? 'usage' : undefined,
      triggerEvent: props.share,
      data: item.values,
      showSymbol: showSymbols,
      symbol: 'circle',
      symbolSize: 5,
      smooth: props.share || area ? false : trendSmoothness,
      smoothMonotone: 'x',
      connectNulls: false,
      clip: true,
      universalTransition: true,
      lineStyle: {
        color: item.color,
        width: area ? 1.35 : index === 0 ? 1.9 : 1.7,
        cap: 'round' as const,
        join: 'round' as const
      },
      itemStyle: {
        color: item.color,
        borderWidth: 0
      },
      areaStyle: props.share || area ? { color: item.color, opacity: props.share ? 0.78 : props.series.length > 1 ? 0.62 : 0.22 } : index === 0
        ? {
            color: hexToRgba(item.color, dark ? 0.12 : 0.09),
            origin: 'start' as const
          }
        : undefined,
      emphasis: {
        focus: 'series' as const,
        scale: 1.45,
        lineStyle: { width: 2.8 },
        itemStyle: {
          color: item.color,
          borderColor: chartSurface,
          borderWidth: 2,
          shadowBlur: 7,
          shadowColor: hexToRgba(item.color, 0.28)
        }
      },
      tooltip: {
        valueFormatter: (value: unknown) => formatTokens(Number(value))
      }
    }))
  }
})

onMounted(() => {
  themeObserver = new MutationObserver(() => {
    isDark.value = document.documentElement.classList.contains('dark')
  })
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
})

onUnmounted(() => {
  themeObserver?.disconnect()
})
</script>

<style scoped>
.dashboard-trend-stage {
  position: relative;
  height: 350px;
  min-height: 350px;
  background: var(--surface);
  transition: background-color 160ms ease;
}

.dashboard-echart {
  width: 100%;
  height: 100%;
}

.dashboard-chart-loading {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: grid;
  place-items: center;
  background: color-mix(in srgb, var(--surface) 64%, transparent);
  backdrop-filter: blur(1.5px);
}

.dashboard-chart-empty {
  display: grid;
  height: 100%;
  place-items: center;
  color: var(--dashboard-subtle, #999b94);
  font-size: 13px;
}

@media (min-width: 1181px) and (max-height: 1050px) {
  .dashboard-trend-stage {
    height: 290px;
    min-height: 290px;
  }
}

@media (min-width: 1181px) and (max-height: 940px) {
  .dashboard-trend-stage {
    height: 270px;
    min-height: 270px;
  }
}

@media (max-width: 720px) {
  .dashboard-trend-stage {
    height: 300px;
    min-height: 300px;
  }
}
</style>

<template>
  <div class="dashboard-activity-layout">
    <aside class="dashboard-activity-summary" :aria-label="t('dashboard.overview.usageSummary')">
      <header class="dashboard-activity-header">
        <div>
          <h2>{{ t('dashboard.overview.usageSummary') }}</h2>
        </div>
      </header>

      <dl class="dashboard-token-summary">
        <div v-for="item in summaryMetrics" :key="item.key">
          <dt>{{ item.label }}</dt>
          <dd v-if="!loading">
            <strong>{{ item.value }}</strong>
            <small>{{ item.caption }}</small>
          </dd>
          <dd v-else>
            <i class="dashboard-activity-skeleton dashboard-activity-skeleton-value" />
            <i class="dashboard-activity-skeleton dashboard-activity-skeleton-meta" />
          </dd>
        </div>
      </dl>

      <div class="dashboard-activity-insights">
        <span>
          {{ t('dashboard.overview.activeDays') }}
          <b v-if="!loading">{{ summary.activeDays }}</b>
          <i v-else class="dashboard-activity-skeleton dashboard-activity-skeleton-inline" />
        </span>
        <span>
          {{ t('dashboard.overview.peakDay') }}
          <b v-if="!loading && summary.peakDay">
            {{ formatDay(summary.peakDay) }} · {{ formatTokenCount(summary.peakValue) }}
          </b>
          <b v-else-if="!loading">--</b>
          <i v-else class="dashboard-activity-skeleton dashboard-activity-skeleton-inline" />
        </span>
      </div>
    </aside>

    <div class="dashboard-calendar-panel">
      <div class="dashboard-calendar-panel-inner">
        <header class="dashboard-calendar-panel-header">
          <div class="dashboard-calendar-heading">
            <button
              type="button"
              class="dashboard-calendar-heading-button"
              :title="t('dashboard.dailyReport.todayReport')"
              @click="selectDay(endDate)"
            >
              <span>{{ t('dashboard.overview.tokenActivity') }}</span>
              <Icon name="sparkles" size="xs" />
            </button>
          </div>

          <div class="dashboard-calendar-controls">
            <div
              v-if="calendarWeekCount < FULL_CALENDAR_WEEK_COUNT"
              class="dashboard-calendar-navigation"
              role="group"
              :aria-label="t('dashboard.overview.heatmapPeriod')"
            >
              <button
                type="button"
                :title="t('dashboard.overview.previousPeriod')"
                :aria-label="t('dashboard.overview.previousPeriod')"
                :disabled="!canMoveCalendarBackward"
                @click="moveCalendarPage(1)"
              >
                <Icon name="chevronLeft" size="xs" />
              </button>
              <button
                type="button"
                :title="t('dashboard.overview.nextPeriod')"
                :aria-label="t('dashboard.overview.nextPeriod')"
                :disabled="!canMoveCalendarForward"
                @click="moveCalendarPage(-1)"
              >
                <Icon name="chevronRight" size="xs" />
              </button>
            </div>

            <div
              class="dashboard-calendar-modes"
              role="group"
              :aria-label="t('dashboard.overview.heatmapGranularity')"
            >
              <button
                v-for="item in modeOptions"
                :key="item.value"
                type="button"
                :class="activityMode === item.value && 'active'"
                :aria-pressed="activityMode === item.value"
                @click="activityMode = item.value"
              >
                {{ item.label }}
              </button>
            </div>
          </div>
        </header>

        <p v-if="selectedArchive" class="archive-detail" role="status">
          {{ selectedArchive.day }} · {{ activityText(selectedArchive) }}
          <button :aria-label="t('common.close')" @click="archiveDate = ''"><Icon name="x" size="xs" /></button>
        </p>
        <div ref="calendarStageRef" class="dashboard-calendar-stage">
          <div v-if="loading" class="dashboard-calendar-loading">
            <LoadingSpinner size="md" />
          </div>
          <div v-if="activityMode === 'weekly'" class="week-plot" role="group" :aria-label="t('dashboard.charts.weekTotal')">
            <div v-for="week in weekBars" :key="week.day" class="week-column" :class="{ 'align-right': week.right }" tabindex="0"
              :aria-label="week.label" :data-label="week.label">
              <i :style="{ height: week.height + '%' }" />
              <span v-if="week.tick">{{ week.tick }}</span>
            </div>
          </div>
          <VChart v-else
            :key="isDark ? 'dark' : 'light'"
            class="dashboard-calendar-chart"
            :option="chartOption"
            :update-options="updateOptions"
            :autoresize="{ throttle: 80 }"
            @click="handleChartClick"
          />
          <div v-if="!loading && !hasData" class="dashboard-calendar-empty">
            {{ t('dashboard.noDataAvailable') }}
          </div>
          <div v-if="activityMode !== 'weekly'" class="dashboard-calendar-legend" aria-hidden="true">
            <span>{{ t('dashboard.overview.lessUsage') }}</span>
            <i v-for="color in legendColors" :key="color" :style="{ backgroundColor: color }" />
            <span>{{ t('dashboard.overview.moreUsage') }}</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { formatTokenCount } from '@/utils/tokenCount'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { use } from 'echarts/core'
import { HeatmapChart } from 'echarts/charts'
import {
  AriaComponent,
  CalendarComponent,
  TooltipComponent,
  VisualMapComponent
} from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import type { EChartsOption } from 'echarts'
import VChart from 'vue-echarts'
import { formatCompactNumber } from '@/utils/format'
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'
import Icon from '@/components/icons/Icon.vue'
import {
  FULL_CALENDAR_WEEK_COUNT,
  getCalendarCellSize,
  getCalendarPageEndDate,
  getCalendarWeekCount,
  getVisibleCalendarStartDate
} from './dashboardCalendarLayout'
import {
  activityAccent,
  activityAxisColor,
  activityEmpty,
  activityEmptyDark,
  activityHeatmapDark,
  activityHeatmapLight,
  activitySurface,
  activitySurfaceDark,
} from './dashboardActivityTheme'

use([
  CanvasRenderer,
  HeatmapChart,
  CalendarComponent,
  TooltipComponent,
  VisualMapComponent,
  AriaComponent
])

export interface DashboardCalendarPoint {
  day: string
  value: number
  requests?: number
  missing?: number
  archived?: boolean
}

type ActivityMode = 'daily' | 'weekly' | 'cumulative'

const props = defineProps<{
  data: DashboardCalendarPoint[]
  startDate: string
  endDate: string
  totalTokens?: number
  usageScope?: string
  unknownTotal?: boolean
  loading?: boolean
}>()

const emit = defineEmits<{
  (event: 'select-day', day: string): void
}>()

const { t, locale } = useI18n()
const isDark = ref(document.documentElement.classList.contains('dark'))
const activityMode = ref<ActivityMode>('daily')
const calendarStageRef = ref<HTMLElement | null>(null)
const calendarCellSize = ref(14)
const calendarWeekCount = ref(FULL_CALENDAR_WEEK_COUNT)
const calendarPage = ref(0)
const updateOptions = {
  notMerge: false,
  lazyUpdate: false,
  replaceMerge: ['calendar', 'series', 'visualMap']
}
const lightColors = activityHeatmapLight
const darkColors = activityHeatmapDark
const DAY_IN_MS = 24 * 60 * 60 * 1000
let themeObserver: MutationObserver | null = null
let calendarResizeObserver: ResizeObserver | null = null

const parseDay = (day: string): number => {
  const [year, month, date] = day.split('-').map(Number)
  if (!year || !month || !date) return Number.NaN
  return Date.UTC(year, month - 1, date)
}

const formatDayKey = (timestamp: number): string => {
  const date = new Date(timestamp)
  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, '0'),
    String(date.getUTCDate()).padStart(2, '0')
  ].join('-')
}

const startOfWeek = (timestamp: number): number => {
  const day = new Date(timestamp).getUTCDay()
  return timestamp - ((day + 6) % 7) * DAY_IN_MS
}

const points = computed(() => new Map(props.data.map(p => [p.day, p])))
const archiveDate = ref('')
const selectedArchive = computed(() => points.value.get(archiveDate.value))
const activityText = (p: DashboardCalendarPoint) => {
  const count = t('dashboard.overview.requestCount', { count: formatCompactNumber(p.requests) })
  if (p.missing && p.missing === p.requests) return count
  return count + ' · ' + t('dashboard.overview.tokenUsage') + ' ' + formatTokenCount(p.value)
}
const selectDay = (day: string) => {
  if (points.value.get(day)?.archived) archiveDate.value = day
  else emit('select-day', day)
}
const usageByDay = computed(() => {
  const values = new Map<string, number>()
  props.data.forEach((item) => {
    const value = Number(item.value)
    if (!item.day || !Number.isFinite(value)) return
    values.set(item.day, (values.get(item.day) || 0) + Math.max(0, value))
  })
  return values
})

const dailyWindowEntries = computed<[string, number][]>(() => {
  const start = parseDay(props.startDate)
  const end = parseDay(props.endDate)
  if (!Number.isFinite(start) || !Number.isFinite(end)) return []

  const entries: [string, number][] = []
  for (let cursor = start; cursor <= end; cursor += DAY_IN_MS) {
    const day = formatDayKey(cursor)
    entries.push([day, usageByDay.value.get(day) || 0])
  }
  return entries
})

const legendColors = computed(() => (isDark.value ? darkColors : lightColors))

const formatDay = (day: string): string => {
  const timestamp = parseDay(day)
  if (!Number.isFinite(timestamp)) return day
  return new Intl.DateTimeFormat(locale.value.startsWith('zh') ? 'zh-CN' : 'en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC'
  }).format(new Date(timestamp))
}

const formatWeekRange = (day: string): string => {
  const timestamp = parseDay(day)
  if (!Number.isFinite(timestamp)) return day
  const start = startOfWeek(timestamp)
  return `${formatDay(formatDayKey(start))} - ${formatDay(formatDayKey(start + 6 * DAY_IN_MS))}`
}

const weeklyTotals = computed(() => {
  const values = new Map<string, number>()
  usageByDay.value.forEach((value, day) => {
    const week = formatDayKey(startOfWeek(parseDay(day)))
    values.set(week, (values.get(week) || 0) + value)
  })
  return values
})

const heatmapEntries = computed<[string, number][]>(() => {
  if (activityMode.value === 'cumulative') {
    let runningTotal = props.data.reduce((sum, p) => sum + (p.day < props.startDate ? p.value : 0), 0)
    return dailyWindowEntries.value.map(([day, value]) => {
      runningTotal += value
      return [day, runningTotal] as [string, number]
    })
  }

  return dailyWindowEntries.value
})

const visibleCalendarEndDate = computed(() => getCalendarPageEndDate(
  props.startDate,
  props.endDate,
  calendarWeekCount.value,
  calendarPage.value
))

const visibleCalendarStartDate = computed(() => getVisibleCalendarStartDate(
  props.startDate,
  visibleCalendarEndDate.value,
  calendarWeekCount.value
))

const visibleHeatmapEntries = computed(() => heatmapEntries.value.filter(([day]) => (
  day >= visibleCalendarStartDate.value && day <= visibleCalendarEndDate.value
)))


const weekBars = computed(() => {
  const first = startOfWeek(parseDay(visibleCalendarStartDate.value))
  const last = parseDay(visibleCalendarEndDate.value)
  const bars = []
  for (let cursor = first; cursor <= last; cursor += 7 * DAY_IN_MS) {
    const day = formatDayKey(cursor)
    const value = weeklyTotals.value.get(day) ?? 0
    const tick = day.slice(5, 7) !== formatDayKey(cursor - 7 * DAY_IN_MS).slice(5, 7)
      ? day.slice(5, 7) : ''
    bars.push({ day, tick, value, label: formatWeekRange(day) + ' · ' + formatTokenCount(value) })
  }
  const max = Math.max(1, ...bars.map(bar => bar.value))
  return bars.map((bar, i) => ({ ...bar, right: i >= bars.length / 2, height: bar.value * 100 / max }))
})
const hasData = computed(() => activityMode.value === 'weekly' ? weekBars.value.some(bar => bar.value > 0) : visibleHeatmapEntries.value.some(([day, value]) => value > 0 || points.value.get(day)?.requests))
const canMoveCalendarBackward = computed(() => visibleCalendarStartDate.value > props.startDate)
const canMoveCalendarForward = computed(() => visibleCalendarEndDate.value < props.endDate)

const summary = computed(() => {
  let total = 0
  let activeDays = 0
  let peakDay = ''
  let peakValue = 0

  dailyWindowEntries.value.forEach(([day, value]) => {
    total += value
    if (value > 0 || points.value.get(day)?.requests) activeDays += 1
    if (value > peakValue) {
      peakDay = day
      peakValue = value
    }
  })

  const endTimestamp = parseDay(props.endDate)
  const weekStart = Number.isFinite(endTimestamp) ? startOfWeek(endTimestamp) : Number.NaN
  const weekKey = Number.isFinite(weekStart) ? formatDayKey(weekStart) : ''

  return {
    total,
    activeDays,
    endDay: usageByDay.value.get(props.endDate) || 0,
    currentWeek: weeklyTotals.value.get(weekKey) || 0,
    weekRange: Number.isFinite(weekStart) ? formatWeekRange(props.endDate) : '',
    peakDay,
    peakValue
  }
})

const summaryMetrics = computed(() => [
  {
    key: 'daily',
    label: t('dashboard.overview.dailyToken'),
    value: formatTokenCount(summary.value.endDay),
    caption: formatDay(props.endDate)
  },
  {
    key: 'weekly',
    label: t('dashboard.overview.weeklyToken'),
    value: formatTokenCount(summary.value.currentWeek),
    caption: summary.value.weekRange
  },
  {
    key: 'cumulative',
    label: t('dashboard.overview.cumulativeToken'),
    value: props.unknownTotal ? '--' : formatTokenCount(props.totalTokens || 0),
    caption: props.usageScope || t('dashboard.overview.recordedUsage')
  }
])

const modeOptions = computed<{ value: ActivityMode; label: string }[]>(() => [
  { value: 'daily', label: t('dashboard.overview.dailyHeatmap') },
  { value: 'weekly', label: t('dashboard.overview.weeklyHeatmap') },
  { value: 'cumulative', label: t('dashboard.overview.cumulativeHeatmap') }
])

const moveCalendarPage = (change: number) => {
  const nextPage = Math.max(0, calendarPage.value + change)
  if (nextPage > calendarPage.value && !canMoveCalendarBackward.value) return
  if (nextPage < calendarPage.value && !canMoveCalendarForward.value) return
  calendarPage.value = nextPage
}

watch(
  [() => props.startDate, () => props.endDate, calendarWeekCount],
  () => {
    calendarPage.value = 0
    archiveDate.value = ''
  }
)

const updateCalendarCellSize = () => {
  const stage = calendarStageRef.value
  if (!stage) return

  const nextWeekCount = getCalendarWeekCount(stage.clientWidth)
  if (nextWeekCount !== calendarWeekCount.value) calendarWeekCount.value = nextWeekCount

  const nextSize = getCalendarCellSize(stage.clientWidth, stage.clientHeight, nextWeekCount)
  if (nextSize !== calendarCellSize.value) calendarCellSize.value = nextSize
}

const chartOption = computed<EChartsOption>(() => {
  const dark = isDark.value
  const colors = dark ? darkColors : lightColors
  const values = visibleHeatmapEntries.value.filter(([day, value]) => value > 0 || points.value.get(day)?.requests)
  const sortedValues = values.map(([, value]) => value).sort((left, right) => left - right)
  const scaleCeiling = sortedValues[Math.floor((sortedValues.length - 1) * 0.95)] || 0
  const maxValue = Math.max(1, scaleCeiling)
  const surface = dark ? activitySurfaceDark : activitySurface
  const empty = dark ? activityEmptyDark : activityEmpty
  const text = activityAxisColor(dark)

  return {
    backgroundColor: surface,
    textStyle: {
      color: text,
      fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    },
    animation: true,
    animationDuration: 260,
    animationDurationUpdate: 240,
    animationEasing: 'cubicOut',
    aria: {
      enabled: true,
      decal: { show: false }
    },
    tooltip: {
      confine: true,
      backgroundColor: dark ? activitySurfaceDark : activitySurface,
      borderColor: dark ? 'rgba(240, 238, 230, 0.12)' : 'rgba(42, 47, 40, 0.12)',
      borderWidth: 1,
      padding: [9, 11],
      textStyle: {
        color: dark ? '#f1eee7' : '#3e413b',
        fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        fontSize: 12
      },
      formatter: (params: unknown) => {
        const point = params as { value?: [string, number] }
        const [day = '', value = 0] = point.value || []
        const record = points.value.get(day)
        if (record?.archived && activityMode.value === 'daily') {
          return day + '<br>' + activityText(record)
        }
        const heading = activityMode.value === 'weekly' ? formatWeekRange(day) : day
        const label = activityMode.value === 'cumulative'
          ? t('dashboard.overview.cumulativeToken')
          : t('dashboard.overview.tokenUsage')
        const detail = record?.archived ? activityText(record) : record ? t('dashboard.dailyReport.open') : ''
        return `${heading}<br>${label} <strong>${formatTokenCount(Number(value))}</strong><br><span style="color:${text}">${detail}</span>`
      },
      extraCssText: `border-radius: 8px; box-shadow: 0 10px 28px rgba(17, 24, 39, ${dark ? '0.24' : '0.10'});`
    },
    visualMap: {
      show: false,
      min: 0,
      max: maxValue,
      calculable: false,
      inRange: { color: colors }
    },
    calendar: {
      top: 18,
      left: 'center',
      range: [visibleCalendarStartDate.value, visibleCalendarEndDate.value],
      cellSize: [calendarCellSize.value, calendarCellSize.value],
      splitLine: { show: false },
      itemStyle: {
        color: empty,
        borderColor: surface,
        borderWidth: 1.5,
        borderRadius: 3
      },
      dayLabel: {
        firstDay: 1,
        nameMap: locale.value.startsWith('zh') ? 'ZH' : 'EN',
        color: text,
        fontSize: 10,
        margin: 8
      },
      monthLabel: {
        nameMap: locale.value.startsWith('zh') ? 'ZH' : 'EN',
        color: text,
        fontSize: 10,
        margin: 8
      },
      yearLabel: { show: false }
    },
    series: [{
      id: 'dashboard-token-activity-calendar',
      type: 'heatmap',
      coordinateSystem: 'calendar',
      data: values.map(([day, value]) => [day, value]),
      cursor: 'pointer',
      itemStyle: {
        borderColor: surface,
        borderWidth: 1.5,
        borderRadius: 3
      },
      emphasis: {
        itemStyle: {
          borderColor: dark ? '#e3b48f' : activityAccent,
          borderWidth: 1.5,
          borderRadius: 3,
          shadowBlur: 8,
          shadowColor: dark ? 'rgba(227, 180, 143, 0.28)' : 'rgba(170, 113, 73, 0.28)'
        }
      }
    }]
  }
})

const handleChartClick = (params: unknown) => {
  const point = params as { value?: [string, number] }
  const day = point.value?.[0]
  if (day && points.value.has(day)) selectDay(day)
}

onMounted(() => {
  themeObserver = new MutationObserver(() => {
    isDark.value = document.documentElement.classList.contains('dark')
  })
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })

  calendarResizeObserver = new ResizeObserver(updateCalendarCellSize)
  if (calendarStageRef.value) calendarResizeObserver.observe(calendarStageRef.value)
  requestAnimationFrame(updateCalendarCellSize)
})

onUnmounted(() => {
  themeObserver?.disconnect()
  calendarResizeObserver?.disconnect()
})
</script>

<style scoped>
.week-plot { display:flex; align-items:stretch; position:absolute; inset:24px 6px 26px; gap:3px; border-bottom:1px solid var(--border); background:repeating-linear-gradient(to top, var(--border) 0 1px,transparent 1px 25%); }
.week-column { position:relative; display:flex; flex:1; min-width:0; align-items:flex-end; }
.week-column i { width:100%; background:var(--accent); opacity:.78; border-radius:3px 3px 0 0; }
.week-column span { position:absolute; top:100%; font:11px/24px ui-monospace,monospace; color:var(--subtle); }
.week-column:is(:focus,:hover) { background:var(--card); }
.week-column:is(:focus,:hover) i { opacity:1; }
.week-column:is(:focus,:hover)::before { content:attr(data-label); position:absolute; top:0; left:0; padding:5px 8px; background:var(--surface); color:var(--fg); border:1px solid var(--border); border-radius:5px; z-index:2; width:max-content; max-width:125px; font-size:11px; }
.week-column.align-right::before { left:auto; right:0; }
.archive-detail { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; margin: 8px 0; color: var(--subtle); font-size: 12px; }
.archive-detail button { padding: 4px; }
.dashboard-activity-layout {
  display: grid;
  height: 208px;
  min-height: 208px;
  grid-template-columns: minmax(280px, 0.32fr) minmax(0, 1fr);
  gap: 24px;
}

.dashboard-activity-summary {
  display: flex;
  min-width: 0;
  flex-direction: column;
  overflow: hidden;
  border-right: 1px solid var(--dashboard-divider, #eff1f3);
  padding-right: 24px;
}

.dashboard-activity-header,
.dashboard-calendar-panel-header {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
}

.dashboard-activity-header {
  margin-bottom: 8px;
}

.dashboard-activity-header > div,
.dashboard-calendar-heading {
  display: grid;
  min-width: 0;
  gap: 1px;
}

.dashboard-activity-header h2,
.dashboard-calendar-heading-button > span {
  overflow: hidden;
  color: var(--dashboard-text, #111318);
  font-family: Georgia, "Times New Roman", serif;
  font-size: 16px;
  font-weight: 500;
  line-height: 20px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dashboard-calendar-heading-button {
  display: inline-flex;
  min-width: 0;
  align-items: center;
  gap: 6px;
  border: 0;
  padding: 0;
  background: transparent;
  color: var(--dashboard-text, #111318);
  cursor: pointer;
  transition: color 160ms ease;
}

.dashboard-calendar-heading-button svg {
  flex: 0 0 auto;
  color: #aa7149;
  transition: color 160ms ease;
}

.dashboard-calendar-heading-button:hover > span,
.dashboard-calendar-heading-button:hover svg {
  color: #895634;
}

.dashboard-calendar-heading-button:focus-visible {
  outline: 2px solid #aa7149;
  outline-offset: 4px;
}

.dashboard-activity-header span,
.dashboard-activity-header > small,
.dashboard-calendar-heading small {
  color: var(--dashboard-subtle, #9ca3af);
  font-size: 10px;
  font-weight: 500;
  line-height: 14px;
}

.dashboard-activity-header > small {
  flex: 0 0 auto;
}

.dashboard-token-summary {
  display: grid;
  min-height: 0;
  flex: 1;
  grid-template-rows: repeat(3, minmax(0, 1fr));
  margin: 0;
}

.dashboard-token-summary > div {
  display: grid;
  min-width: 0;
  grid-template-columns: minmax(76px, 0.7fr) minmax(0, 1.3fr);
  align-items: center;
  gap: 16px;
}

.dashboard-token-summary > div + div {
  border-top: 1px solid var(--dashboard-divider, #eff1f3);
}

.dashboard-token-summary dt {
  color: var(--dashboard-muted, #6b7280);
  font-size: 12px;
  font-weight: 550;
  line-height: 16px;
}

.dashboard-token-summary dd {
  display: grid;
  min-width: 0;
  justify-items: end;
  margin: 0;
}

.dashboard-token-summary strong {
  max-width: 100%;
  text-align: end;
  color: var(--dashboard-text, #111318);
  font-size: 19px;
  font-variant-numeric: tabular-nums;
  font-weight: 650;
  line-height: 1.2;
  white-space: normal;
}

.dashboard-token-summary dd small {
  max-width: 100%;
  overflow: hidden;
  color: var(--dashboard-subtle, #9ca3af);
  font-size: 9px;
  line-height: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dashboard-activity-insights {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  border-top: 1px solid var(--dashboard-divider, #eff1f3);
  padding-top: 6px;
  color: var(--dashboard-subtle, #9ca3af);
  font-size: 9px;
  line-height: 13px;
}

.dashboard-activity-insights span {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
}

.dashboard-activity-insights b {
  overflow: hidden;
  color: var(--dashboard-muted, #6b7280);
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  text-overflow: ellipsis;
}

.dashboard-activity-skeleton {
  display: block;
  border-radius: 4px;
  background: var(--dashboard-skeleton, #f0f1f3);
  animation: dashboard-activity-pulse 1.4s ease-in-out infinite;
}

.dashboard-activity-skeleton-value {
  width: 74%;
  height: 17px;
}

.dashboard-activity-skeleton-meta {
  width: 52%;
  height: 8px;
  margin-top: 3px;
}

.dashboard-activity-skeleton-inline {
  width: 38px;
  height: 9px;
}

.dashboard-calendar-panel {
  min-width: 0;
  overflow: hidden;
}

.dashboard-calendar-panel-inner {
  display: grid;
  width: 100%;
  min-width: 0;
  height: 208px;
  grid-template-rows: 36px minmax(0, 1fr);
}

.dashboard-calendar-panel-header {
  padding: 0 8px 0 14px;
}

.dashboard-calendar-controls {
  display: flex;
  min-width: 0;
  flex: 0 1 auto;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
}

.dashboard-calendar-navigation {
  display: inline-flex;
  flex: 0 0 auto;
  gap: 2px;
}

.dashboard-calendar-navigation button {
  display: grid;
  width: 27px;
  height: 27px;
  place-items: center;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface);
  color: var(--subtle);
  transition: border-color 160ms ease, color 160ms ease, background-color 160ms ease;
}

.dashboard-calendar-navigation button:not(:disabled) {
  cursor: pointer;
}

.dashboard-calendar-navigation button:not(:disabled):hover {
  background: var(--card);
  color: var(--fg);
}

.dashboard-calendar-navigation button:disabled {
  cursor: default;
  opacity: 0.35;
}

.dashboard-calendar-modes {
  display: inline-grid;
  flex: 0 0 auto;
  grid-template-columns: repeat(3, minmax(46px, 1fr));
  gap: 1px;
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 1px;
  background: var(--surface);
}

.dashboard-calendar-modes button {
  height: 23px;
  border: 0;
  border-radius: 5px;
  padding: 0 7px;
  background: transparent;
  color: var(--subtle);
  cursor: pointer;
  font-size: 10px;
  font-weight: 550;
  line-height: 23px;
  transition: background-color 160ms ease, color 160ms ease;
  white-space: nowrap;
}

.dashboard-calendar-modes button:hover {
  background: var(--card);
  color: var(--fg);
}

.dashboard-calendar-modes button.active {
  background: var(--selected, var(--card));
  color: var(--fg);
}

.dashboard-calendar-stage {
  position: relative;
  min-width: 0;
  min-height: 0;
  background: var(--dashboard-surface, #fff);
}

.dashboard-calendar-chart {
  width: 100%;
  height: 100%;
}

.dashboard-calendar-loading {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: grid;
  place-items: center;
  background: rgb(255 254 251 / 64%);
  backdrop-filter: blur(1.5px);
}

.dashboard-calendar-empty {
  position: absolute;
  inset: 20px 0 30px;
  display: grid;
  place-items: center;
  color: var(--dashboard-subtle, #9ca3af);
  font-size: 13px;
  pointer-events: none;
}

.dashboard-calendar-legend {
  position: absolute;
  right: 8px;
  bottom: 1px;
  display: flex;
  align-items: center;
  gap: 5px;
  color: var(--dashboard-subtle, #9ca3af);
  font-size: 9px;
  pointer-events: none;
}

.dashboard-calendar-legend i {
  width: 11px;
  height: 11px;
  border-radius: 3px;
}

:global(html.dark .dashboard-calendar-stage) {
  background: #232620;
}

:global(html.dark .dashboard-calendar-loading) {
  background: rgb(35 38 32 / 64%);
}

@keyframes dashboard-activity-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.55; }
}

@media (min-width: 1181px) and (max-height: 1050px) {
  .dashboard-activity-layout,
  .dashboard-calendar-panel-inner {
    height: 178px;
    min-height: 178px;
  }

  .dashboard-activity-header {
    margin-bottom: 4px;
  }

  .dashboard-token-summary strong {
    font-size: 17px;
    line-height: 20px;
  }

  .dashboard-activity-insights {
    padding-top: 4px;
  }

  .dashboard-calendar-panel-inner {
    grid-template-rows: 32px minmax(0, 1fr);
  }

  .dashboard-calendar-modes button {
    height: 22px;
    line-height: 22px;
  }
}

@media (min-width: 1181px) and (max-height: 940px) {
  .dashboard-activity-layout,
  .dashboard-calendar-panel-inner {
    height: 164px;
    min-height: 164px;
  }

  .dashboard-activity-layout {
    grid-template-columns: minmax(270px, 0.3fr) minmax(0, 1fr);
    gap: 20px;
  }

  .dashboard-activity-summary {
    padding-right: 20px;
  }

  .dashboard-activity-header span {
    display: none;
  }

  .dashboard-token-summary > div {
    gap: 12px;
  }

  .dashboard-token-summary strong {
    font-size: 16px;
    line-height: 19px;
  }

  .dashboard-calendar-panel-inner {
    grid-template-rows: 30px minmax(0, 1fr);
  }
}

@media (max-width: 980px) {
  .dashboard-activity-layout {
    height: auto;
    min-height: 0;
    grid-template-columns: 1fr;
    gap: 14px;
  }

  .dashboard-activity-summary {
    border-right: 0;
    border-bottom: 1px solid var(--dashboard-divider, #eff1f3);
    padding: 0 0 12px;
  }

  .dashboard-token-summary {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    grid-template-rows: auto;
    gap: 0;
  }

  .dashboard-token-summary > div {
    display: grid;
    grid-template-columns: 1fr;
    align-items: start;
    gap: 3px;
    padding: 8px 16px 8px 0;
  }

  .dashboard-token-summary > div + div {
    border-top: 0;
    border-left: 1px solid var(--dashboard-divider, #eff1f3);
    padding-left: 16px;
  }

  .dashboard-token-summary dd {
    justify-items: start;
  }

  .dashboard-activity-insights {
    margin-top: 4px;
  }

  .dashboard-calendar-panel-inner {
    height: 192px;
    min-height: 192px;
  }
}

@media (max-width: 640px) {
  .dashboard-token-summary {
    grid-template-columns: 1fr;
  }

  .dashboard-token-summary > div,
  .dashboard-token-summary > div + div {
    grid-template-columns: 110px minmax(0, 1fr);
    align-items: center;
    border-top: 1px solid var(--dashboard-divider, #eff1f3);
    border-left: 0;
    padding: 9px 0;
  }

  .dashboard-token-summary dd {
    justify-items: end;
  }

  .dashboard-activity-insights {
    align-items: flex-start;
    flex-direction: column;
    gap: 4px;
  }

  .dashboard-calendar-panel-header {
    align-items: flex-start;
    flex-direction: column;
    gap: 6px;
    padding-bottom: 8px;
  }

  .dashboard-calendar-controls {
    width: 100%;
    justify-content: flex-start;
  }

  .dashboard-calendar-panel-inner {
    height: 224px;
    min-height: 224px;
    grid-template-rows: auto minmax(0, 1fr);
  }

  .dashboard-calendar-modes {
    width: auto;
    min-width: 0;
    flex: 1 1 auto;
  }

  .dashboard-calendar-modes button {
    padding-inline: 3px;
  }
}

@media (max-width: 360px) {
  .dashboard-calendar-controls {
    align-items: stretch;
    flex-direction: column;
  }

  .dashboard-calendar-modes {
    width: 100%;
  }
}
</style>

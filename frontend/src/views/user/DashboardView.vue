<template>
  <AppLayout>
    <div class="dashboard-page">
      <div v-if="errorMessage" class="dashboard-error" role="alert">
        <Icon name="exclamationCircle" size="sm" />
        <span>{{ errorMessage }}</span>
        <button type="button" @click="refreshDashboard">{{ t('dashboard.overview.retry') }}</button>
      </div>

      <div class="section-heading">
        <h1>{{ t('dashboard.title') }}</h1>
        <button class="details-toggle" :aria-expanded="expanded" @click="expanded = !expanded">
          {{ usageScope }}
          <Icon name="chevronDown" size="xs" :class="{ 'rotate-180': expanded }" />
        </button>
      </div>
      <section class="dashboard-metric-grid" :aria-label="t('dashboard.overview.coreMetrics')">
        <article v-for="metric in metrics" :key="metric.key" class="dashboard-metric-card">
          <p>{{ metric.label }}</p>
          <div v-if="loadingOverview" class="dashboard-value-skeleton" />
          <p v-else class="dashboard-metric-value">{{ metric.value }}</p>
          <div v-show="expanded" class="metric-breakdown">
            <div v-if="!loadingOverview" class="dashboard-metric-scope-row">
              <p class="dashboard-metric-scope">{{ metric.scope }}</p>
              <p v-if="metric.scopeDetail" class="dashboard-metric-scope-detail">
                <span>{{ metric.scopeDetail.label }}</span>
                <strong :title="metric.scopeDetail.value">{{ metric.scopeDetail.value }}</strong>
              </p>
            </div>
            <div v-else class="dashboard-trend-skeleton" />
            <dl
              v-if="!loadingOverview"
              class="dashboard-metric-details"
              :class="`dashboard-metric-details-${metric.details.length}`"
            >
              <div v-for="detail in metric.details" :key="detail.label">
                <dt>{{ detail.label }}</dt>
                <dd :title="detail.value">{{ detail.value }}</dd>
              </div>
            </dl>
          </div>
        </article>
      </section>
      <section class="dashboard-trend-card">
        <header class="section-heading">
          <h2 :title="chartScopeLabel">{{ t('dashboard.overview.tokenUsage') }} <small class="font-normal text-[var(--muted)]">UTC+8</small></h2>
          <div class="dashboard-chart-controls">
            <DashboardDateRangePicker
              v-if="granularity === 'day'"
              v-model:start-date="startDate"
              v-model:end-date="endDate"
              class="dashboard-trend-date"
              compact
              @change="loadTrendSeries"
            />
            <DashboardDateRangePicker
              v-else
              :start-date="hourDate"
              :end-date="hourDate"
              class="dashboard-trend-date"
              mode="single"
              compact
              @change="onHourDateChange"
            />

            <div class="dashboard-segmented" role="group" :aria-label="t('dashboard.granularity')">
              <button
                type="button"
                :class="granularity === 'day' && 'active'"
                :aria-pressed="granularity === 'day'"
                @click="setGranularity('day')"
              >
                {{ t('dashboard.overview.daily') }}
              </button>
              <button
                type="button"
                :class="granularity === 'hour' && 'active'"
                :aria-pressed="granularity === 'hour'"
                @click="setGranularity('hour')"
              >
                {{ t('dashboard.overview.hourly') }}
              </button>
            </div>

            <label class="dashboard-select-shell dashboard-group-select">
              <select v-model="groupMode" :aria-label="t('dashboard.overview.groupBy')" @change="onGroupModeChange">
                <option value="model">{{ t('dashboard.overview.groupByModel') }}</option>
                <option value="api_key">{{ t('dashboard.overview.groupByApiKey') }}</option>
              </select>
              <Icon name="chevronDown" size="sm" />
            </label>

            <label v-if="groupMode === 'api_key'" class="dashboard-select-shell dashboard-key-select">
              <select v-model="selectedApiKeyID" :aria-label="t('dashboard.overview.selectApiKey')" @change="compareKeyID = null; loadTrendSeries()">
                <option :value="null">{{ t('dashboard.overview.allApiKeys') }}</option>
                <option v-for="key in apiKeys" :key="key.id" :value="key.id">
                  {{ apiKeyLabel(key) }}
                </option>
              </select>
              <Icon name="chevronDown" size="sm" />
            </label>
            <label v-if="groupMode === 'api_key' && selectedApiKeyID && apiKeys.length > 1" class="dashboard-select-shell dashboard-key-select">
              <select v-model="compareKeyID" :aria-label="t('dashboard.charts.compare')" @change="loadTrendSeries">
                <option :value="null">{{ t('dashboard.charts.compare') }}</option>
                <option v-for="key in apiKeys.filter(k => k.id !== selectedApiKeyID)" :key="key.id" :value="key.id">{{ apiKeyLabel(key) }}</option>
              </select>
              <Icon name="chevronDown" size="sm" />
            </label>
          </div>
        </header>
        <TrendExplorer :key="groupMode" :labels="chartLabels" :series="chartSeries" :loading="loadingChart"
          :initial-view="groupMode === 'model' ? 'area' : 'trend'"
          :title="groupMode === 'model' ? t('dashboard.model') : t('usage.apiKeyFilter')" />
      </section>

      <section v-if="!compareKeyID">
        <header class="section-heading">
          <h2>{{ t('dashboard.modelDistribution') }}</h2>
          <router-link to="/usage">{{ t('nav.usage') }} <Icon name="chevronRight" size="xs" /></router-link>
        </header>
        <p v-if="modelError" role="alert">
          {{ t('dashboard.overview.loadFailed') }}
          <button @click="loadTrendSeries">{{ t('dashboard.overview.retry') }}</button>
        </p>
        <p v-else-if="loadingChart" class="empty">{{ t('common.loading') }}</p>
        <p v-else-if="!modelRows.length" class="empty">{{ t('dashboard.noUsageRecords') }}</p>
        <ModelComposition v-else v-slot="{ active, highlight }" :items="modelSlices">
        <table class="model-table">
          <thead><tr>
            <th>{{ t('dashboard.model') }}</th>
            <th v-if="showSparks" class="spark">{{ t('dashboard.overview.trend') }}</th>
            <th>{{ t('dashboard.dailyReport.requests') }}</th>
            <th class="wide">{{ t('dashboard.overview.tokenUsage') }}</th>
            <th>{{ t('dashboard.overview.share') }}</th>
            <th class="wide">{{ t('usage.cost') }}</th>
          </tr></thead>
          <tbody>
            <tr v-for="(row, index) in modelRows" :key="row.model"
              :class="{ 'model-active': active === index }"
              @mouseenter="highlight(index)" @mouseleave="highlight(-1)">
              <td><span class="model-name">
                <PlatformIcon v-if="row.platform" :platform="row.platform" size="md" :style="{ color: row.color }" />
                <i v-else :style="{ backgroundColor: row.color }" />
                <span>{{ row.model }}</span>
              </span></td>
              <td v-if="showSparks" class="spark">
                <DashboardSparkline v-if="row.values?.length" :values="row.values" :color="row.color" />
              </td>
              <td>{{ formatCompactNumber(row.requests) }}</td>
              <td class="wide" :title="row.known ? formatTokenCount(row.total_tokens, 'exact') : ''">{{ row.known ? formatTokenCount(row.total_tokens) : '' }}</td>
              <td>
                {{ row.known ? row.share.toFixed(1) + '%' : '' }}
              </td>
              <td class="wide">{{ row.known ? formatSpend(row.actual_cost) : '' }}</td>
            </tr>
          </tbody>
        </table>
        </ModelComposition>
      </section>
      <section class="dashboard-card dashboard-calendar-card">
        <div v-if="earliestActivity < recentStart || calendarPage" class="calendar-period">
          <button :disabled="calendarStartDate <= earliestActivity" :title="t('dashboard.overview.previousPeriod')" @click="changePeriod(1)">
            <Icon name="chevronLeft" size="sm" />
          </button>
          {{ calendarStartDate }} / {{ calendarEndDate }}
          <button :disabled="!calendarPage" :title="t('dashboard.overview.nextPeriod')" @click="changePeriod(-1)">
            <Icon name="chevronRight" size="sm" />
          </button>
        </div>
        <DashboardUsageCalendar
          :data="calendarData"
          :start-date="calendarStartDate"
          :end-date="calendarEndDate"
          :total-tokens="dashboardStats?.total_tokens || 0"
          :usage-scope="usageScope"
          :unknown-total="unknownTotal"
          :loading="loadingCalendar || loadingOverview"
          @select-day="openDailyReport"
        />
      </section>

      <DashboardDailyReportDialog
        :show="dailyReportOpen"
        :date="selectedReportDate"
        timezone="Asia/Shanghai"
        @close="dailyReportOpen = false"
      />
    </div>
  </AppLayout>
</template>

<script setup lang="ts">
import { formatTokenCount } from '@/utils/tokenCount'
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AppLayout from '@/components/layout/AppLayout.vue'
import PlatformIcon from '@/components/common/PlatformIcon.vue'
import Icon from '@/components/icons/Icon.vue'
import DashboardDateRangePicker from '@/components/user/dashboard/DashboardDateRangePicker.vue'
import DashboardUsageCalendar, {
  type DashboardCalendarPoint
} from '@/components/user/dashboard/DashboardUsageCalendar.vue'
import type { DashboardTrendSeries } from '@/components/user/dashboard/DashboardTrendChart.vue'
import TrendExplorer from '@/components/user/dashboard/TrendExplorer.vue'
import DashboardSparkline from '@/components/user/dashboard/DashboardSparkline.vue'
import ModelComposition from '@/components/charts/ModelComposition.vue'
import DashboardDailyReportDialog from '@/components/user/dashboard/DashboardDailyReportDialog.vue'
import { usageAPI, type UserDashboardStats } from '@/api/usage'
import { paymentAPI } from '@/api/payment'
import { keysAPI } from '@/api/keys'
import { useAuthStore } from '@/stores/auth'
import { maskQuickStartKey } from '@/utils/quickstart'
import type {
  ApiKey,
  ModelStat,
  ModelTrendPoint,
  TrendDataPoint
} from '@/types'
import type { UserPaymentSummary } from '@/types/payment'
import { formatCompactNumber, formatDateLocalInput } from '@/utils/format'
import {
  activityAccent,
  dashboardModelTrendPalette
} from '@/components/user/dashboard/dashboardActivityTheme'

type Granularity = 'day' | 'hour'
type GroupMode = 'model' | 'api_key'

interface MetricItem {
  key: string
  label: string
  value: string
  scope: string
  scopeDetail?: MetricDetail
  details: MetricDetail[]
}

interface MetricDetail {
  label: string
  value: string
}

const MODEL_COLOR_PALETTE = dashboardModelTrendPalette
const MAX_CHART_MODEL_SERIES = 8
const API_KEY_COLOR = activityAccent
const DAY_MS = 86_400_000
const CALENDAR_DAY_COUNT = 365

const { t, locale } = useI18n()
const authStore = useAuthStore()
const siteDate = (date: Date) => new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit'
}).format(date)
const today = siteDate(new Date())
const endDate = ref(today)
const startDate = ref(siteDate(new Date(Date.now() - 29 * DAY_MS)))
const hourDate = ref(endDate.value)
const granularity = ref<Granularity>('day')
const groupMode = ref<GroupMode>('model')
const selectedApiKeyID = ref<number | null>(null)

const dashboardStats = ref<UserDashboardStats | null>(null)
const paymentSummary = ref<UserPaymentSummary | null>(null)
const apiKeys = ref<ApiKey[]>([])
const expanded = ref(false)
type ModelRow = Pick<ModelStat, 'model' | 'total_tokens' | 'actual_cost' | 'requests'> & { missing?: number }
const modelStats = ref<ModelRow[]>([])
const compareKeyID = ref<number | null>(null)
const modelError = ref(false)
const chartLabels = ref<string[]>([])
const chartSeries = ref<DashboardTrendSeries[]>([])
const calendarData = ref<DashboardCalendarPoint[]>([])
const loadingOverview = ref(true)
const loadingChart = ref(true)
const loadingCalendar = ref(true)
const dailyReportOpen = ref(false)
const selectedReportDate = ref(endDate.value)
const errorMessage = ref('')
let chartRequestID = 0
let calendarRequestID = 0
let apiKeysPromise: Promise<void> | null = null

const numberLocale = computed(() => (locale.value.startsWith('zh') ? 'zh-CN' : 'en-US'))
const siteTimezone = 'Asia/Shanghai'

const addDays = (value: string, days: number): string => {
  const date = new Date(`${value}T00:00:00`)
  date.setDate(date.getDate() + days)
  return formatDateLocalInput(date)
}

const inclusiveDayCount = (start: string, end: string): number => {
  const startTime = new Date(`${start}T00:00:00`).getTime()
  const endTime = new Date(`${end}T00:00:00`).getTime()
  return Math.max(1, Math.round((endTime - startTime) / DAY_MS) + 1)
}

const recentStart = addDays(today, -(CALENDAR_DAY_COUNT - 1))
const calendarPage = ref(0)
const calendarEndDate = computed(() => addDays(today, -calendarPage.value * CALENDAR_DAY_COUNT))
const calendarStartDate = computed(() => addDays(calendarEndDate.value, -(CALENDAR_DAY_COUNT - 1)))
const chartScopeLabel = computed(() => {
  if (granularity.value === 'hour') {
    return t('dashboard.overview.hourlyScope', { date: hourDate.value })
  }
  return t('dashboard.overview.dailyScope')
})

const accountStartDate = computed(() => {
  const createdAt = authStore.user?.created_at
  return createdAt ? siteDate(new Date(createdAt)) : '1970-01-01'
})

const usageStartDate = computed(() => {
  const since = dashboardStats.value?.usage_since
  return since ? siteDate(new Date(since)) : null
})
const earliestActivity = computed(() => usageStartDate.value ?? today)
const unknownTotal = computed(() => !!dashboardStats.value?.missing_requests &&
  dashboardStats.value.missing_requests === dashboardStats.value.total_requests)
const usageScope = computed(() => {
  if (usageStartDate.value) return t('dashboard.overview.usageSince', { date: usageStartDate.value })
  if (dashboardStats.value?.total_requests === 0) return t('dashboard.noUsageRecords')
  return t('dashboard.overview.recordedUsage')
})

const formatSpend = (value: number) => '$' + (value ?? 0).toFixed(2)
const formatCNY = (value: number): string =>
  new Intl.NumberFormat(numberLocale.value, {
    style: 'currency',
    currency: 'CNY',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(value || 0)

const formatDuration = (value: number): string => {
  if (!value) return '0.00s'
  if (value < 1000) return `${Math.round(value)}ms`
  return `${(value / 1000).toFixed(2)}s`
}

const apiKeyLabel = (key: ApiKey): string => `${key.name} · ${maskQuickStartKey(key.key)}`

const modelPlatform = (model: string) => {
  const name = model.toLowerCase()
  if (name.includes('claude')) return 'anthropic'
  if (name.includes('gemini')) return 'gemini'
  if (name.includes('deepseek')) return 'deepseek'
  if (name.includes('grok')) return 'grok'
  if (/gpt|codex|^o[134]/.test(name)) return 'openai'
  return ''
}

const modelRows = computed(() => {
  const total = modelStats.value.reduce((sum, row) => sum + row.total_tokens, 0)
  const series = new Map(chartSeries.value.map(item => [item.label, item]))
  return [...modelStats.value].sort((a, b) => b.total_tokens - a.total_tokens).map((row, index) => ({
    ...row,
    known: !row.missing || row.requests !== row.missing,
    share: total ? row.total_tokens * 100 / total : 0,
    color: series.get(row.model)?.color ?? MODEL_COLOR_PALETTE[index % MODEL_COLOR_PALETTE.length],
    values: series.get(row.model)?.values,
    platform: modelPlatform(row.model)
  }))
})

const modelSlices = computed(() => modelRows.value.map(row => ({
  name: row.model, value: row.total_tokens, color: row.color
})))
const showSparks = computed(() => groupMode.value === 'model' && chartLabels.value.length > 1)

const metrics = computed<MetricItem[]>(() => {
  const current = dashboardStats.value
  const requests = current?.total_requests || 0
  const tokens = current?.total_tokens || 0
  const usageDays = usageStartDate.value ? inclusiveDayCount(usageStartDate.value, today) : 0
  const knownRequests = requests - (current?.missing_requests || 0)
  const known = (value: string) => unknownTotal.value ? '--' : value
  return [
    {
      key: 'requests',
      label: t('dashboard.overview.totalRequests'),
      value: formatCompactNumber(requests),
      scope: usageScope.value,
      details: [
        {
          label: t('dashboard.overview.dailyAverageRequests'),
          value: usageDays ? formatCompactNumber(Math.round(requests / usageDays)) : '--'
        },
        {
          label: t('dashboard.overview.tokensPerRequest'),
          value: knownRequests ? formatTokenCount(Math.round(tokens / knownRequests)) : '--'
        }
      ]
    },
    {
      key: 'tokens',
      label: t('dashboard.totalTokens'),
      value: known(formatTokenCount(tokens)),
      scope: usageScope.value,
      details: [
        {
          label: t('dashboard.overview.inputTokens'),
          value: known(formatTokenCount(current?.total_input_tokens || 0))
        },
        {
          label: t('dashboard.overview.outputTokens'),
          value: known(formatTokenCount(current?.total_output_tokens || 0))
        },
        {
          label: t('dashboard.overview.cacheTokens'),
          value: known(formatTokenCount(
            (current?.total_cache_creation_tokens || 0) +
            (current?.total_cache_read_tokens || 0)
          ))
        }
      ]
    },
    {
      key: 'cost',
      label: t('dashboard.overview.totalSpend'),
      value: known(formatSpend(current?.total_actual_cost || 0)),
      scope: t('dashboard.overview.currentAvailable') + ' ' + formatSpend(authStore.user?.balance || 0),
      scopeDetail: {
        label: t('dashboard.overview.todayUsageAmount'),
        value: formatSpend(current?.today_actual_cost || 0)
      },
      details: [
        {
          label: t('dashboard.overview.lifetimeActualPayment'),
          value: formatCNY(paymentSummary.value?.net_paid || 0)
        },
        {
          label: t('dashboard.overview.balanceRecharges'),
          value: formatCNY(paymentSummary.value?.balance_paid || 0)
        },
        {
          label: t('dashboard.overview.platformGranted'),
          value: formatCNY(paymentSummary.value?.platform_granted || 0)
        }
      ]
    },
    {
      key: 'duration',
      label: t('dashboard.overview.averageResponseTime'),
      value: known(formatDuration(current?.average_duration_ms || 0)),
      scope: usageScope.value,
      details: [
        {
          label: t('dashboard.overview.currentRPM'),
          value: formatCompactNumber(dashboardStats.value?.rpm || 0)
        },
        {
          label: t('dashboard.overview.currentTPM'),
          value: formatCompactNumber(dashboardStats.value?.tpm || 0)
        }
      ]
    }
  ]
})

const buildBucketKeys = (): string[] => {
  if (granularity.value === 'hour') {
    return Array.from({ length: 24 }, (_, hour) => `${hourDate.value} ${String(hour).padStart(2, '0')}:00`)
  }
  const keys: string[] = []
  let cursor = startDate.value
  while (cursor <= endDate.value) {
    keys.push(cursor)
    cursor = addDays(cursor, 1)
  }
  return keys
}

const formatBucketLabel = (bucket: string): string => {
  if (granularity.value === 'hour') return bucket.slice(11)
  const [, month, day] = bucket.split('-')
  return locale.value.startsWith('zh') ? `${month}月${day}日` : `${month}/${day}`
}

const normalizeTrend = (trend: TrendDataPoint[], buckets: string[]): number[] => {
  const values = new Map(trend.map((point) => [point.date, point.total_tokens]))
  return buckets.map((bucket) => values.get(bucket) || 0)
}

const trendParams = (extra: { model?: string; api_key_id?: number } = {}) => ({
  start_date: granularity.value === 'hour' ? hourDate.value : startDate.value,
  end_date: granularity.value === 'hour' ? hourDate.value : endDate.value,
  granularity: granularity.value,
  timezone: siteTimezone,
  ...extra
})

const loadModelTrendSeries = async (requestID: number, buckets: string[]) => {
  const response = await usageAPI.getDashboardModelTrends({
    ...trendParams(), limit: MAX_CHART_MODEL_SERIES, include_rollups: true
  })
  if (requestID !== chartRequestID) return

  const groups = new Map<number, ModelTrendPoint[]>()
  for (const point of response.trend || []) {
    const group = groups.get(point.rank) ?? []
    group.push(point)
    groups.set(point.rank, group)
  }
  const rows: ModelRow[] = []
  const series: DashboardTrendSeries[] = []
  for (const [rank, points] of [...groups].sort(([a], [b]) => a - b)) {
    const first = points[0]
    const label = first.kind === 'archive' ? t('dashboard.charts.archive')
      : first.kind === 'other' ? t('dashboard.charts.others') : first.model
    const byDate = new Map(points.map(point => [point.date, point.total_tokens]))
    const total = points.reduce((sum, point) => sum + point.total_tokens, 0)
    rows.push({
      model: label, total_tokens: total,
      requests: points.reduce((sum, point) => sum + point.requests, 0),
      missing: points.reduce((sum, point) => sum + (point.missing_requests || 0), 0),
      actual_cost: points.reduce((sum, point) => sum + (point.actual_cost || 0), 0)
    })
    if (total > 0) series.push({
      label, total, values: buckets.map(bucket => byDate.get(bucket) ?? 0),
      color: first.kind === 'archive' ? '#a28769' : first.kind === 'other' ? '#91989c'
        : MODEL_COLOR_PALETTE[(rank - 1) % MODEL_COLOR_PALETTE.length]
    })
  }
  modelStats.value = rows
  chartSeries.value = series
}

const loadCalendarUsage = async () => {
  const requestID = ++calendarRequestID
  loadingCalendar.value = true
  try {
    const response = await usageAPI.getDashboardTrend({
      start_date: '1970-01-01',
      end_date: today,
      granularity: 'day',
      calendar: true,
      timezone: 'Asia/Shanghai'
    })
    if (requestID !== calendarRequestID) return
    calendarData.value = (response.trend || []).map((point) => ({
      day: point.date,
      requests: point.requests,
      missing: point.missing_requests || 0,
      archived: point.archived,
      value: point.total_tokens
    }))
  } catch (error) {
    if (requestID !== calendarRequestID) return
    console.error('Failed to load dashboard calendar:', error)
    calendarData.value = []
  } finally {
    if (requestID === calendarRequestID) loadingCalendar.value = false
  }
}

const ensureApiKeys = async (): Promise<void> => {
  if (apiKeys.value.length > 0) return
  if (apiKeysPromise) return apiKeysPromise
  apiKeysPromise = keysAPI.list(1, 100)
    .then((response) => {
      apiKeys.value = response.items || []
    })
    .finally(() => {
      apiKeysPromise = null
    })
  return apiKeysPromise
}

const loadApiKeyTrendSeries = async (requestID: number, buckets: string[]) => {
  await ensureApiKeys()
  if (requestID !== chartRequestID) return
  const ids = compareKeyID.value ? [selectedApiKeyID.value, compareKeyID.value] : [selectedApiKeyID.value]
  const series = await Promise.all(ids.map(async (id, index) => {
    const key = apiKeys.value.find(key => key.id === id)
    const response = await usageAPI.getDashboardTrend({
      ...trendParams(id ? { api_key_id: id } : {}),
      calendar: !id && granularity.value === 'day'
    })
    return {
      label: key ? apiKeyLabel(key) : t('dashboard.overview.allApiKeys'),
      color: index ? MODEL_COLOR_PALETTE[1] : API_KEY_COLOR,
      values: normalizeTrend(response.trend || [], buckets),
      total: (response.trend || []).reduce((sum, point) => sum + point.total_tokens, 0)
    }
  }))
  if (requestID === chartRequestID) chartSeries.value = series
}

const loadTrendSeries = async () => {
  const requestID = ++chartRequestID
  loadingChart.value = true
  modelStats.value = []
  chartSeries.value = []
  modelError.value = false
  const buckets = buildBucketKeys()
  chartLabels.value = buckets.map(formatBucketLabel)
  try {
    if (groupMode.value === 'model') {
      await loadModelTrendSeries(requestID, buckets)
    } else if (!selectedApiKeyID.value) {
      await Promise.all([ensureApiKeys(), loadModelTrendSeries(requestID, buckets)])
      if (requestID === chartRequestID && chartSeries.value.length) {
        const values = buckets.map((_, i) => chartSeries.value.reduce((sum, row) => sum + row.values[i], 0))
        chartSeries.value = [{ label: t('dashboard.overview.allApiKeys'), color: API_KEY_COLOR, values }]
      }
    } else {
      await Promise.all([
        loadApiKeyTrendSeries(requestID, buckets),
        !compareKeyID.value && usageAPI.getDashboardModels(trendParams({ api_key_id: selectedApiKeyID.value }))
          .then(response => {
            if (requestID === chartRequestID) modelStats.value = response.models || []
          })
          .catch(() => {
            if (requestID === chartRequestID) modelError.value = true
          })
      ])
    }
  } catch (error) {
    if (requestID !== chartRequestID) return
    console.error('Failed to load dashboard trend:', error)
    chartSeries.value = []
    errorMessage.value = t('dashboard.overview.loadFailed')
  } finally {
    if (requestID === chartRequestID) loadingChart.value = false
  }
}

const loadOverview = async () => {
  loadingOverview.value = true
  try {
    const [dashboard, currentPayment] =
      await Promise.all([
        usageAPI.getDashboardStats({ summary_only: true, timezone: siteTimezone }),
        paymentAPI.getSummary({
          start_date: accountStartDate.value,
          end_date: today,
          timezone: siteTimezone
        }),
        authStore.refreshUser()
      ])
    dashboardStats.value = dashboard
    paymentSummary.value = currentPayment
  } catch (error) {
    console.error('Failed to load dashboard:', error)
    errorMessage.value = t('dashboard.overview.loadFailed')
  } finally {
    loadingOverview.value = false
  }
}

const refreshDashboard = async () => {
  errorMessage.value = ''
  await Promise.allSettled([
    loadOverview(),
    loadTrendSeries(),
    loadCalendarUsage()
  ])
}

const changePeriod = (delta: number) => {
  calendarPage.value += delta
}

const openDailyReport = (date: string) => {
  selectedReportDate.value = date
  dailyReportOpen.value = true
}

const setGranularity = async (value: Granularity) => {
  if (granularity.value === value) return
  granularity.value = value
  await loadTrendSeries()
}

const onHourDateChange = async (value: { startDate: string; endDate: string }) => {
  hourDate.value = value.endDate
  await loadTrendSeries()
}

const onGroupModeChange = async () => {
  compareKeyID.value = null
  if (groupMode.value === 'model') selectedApiKeyID.value = null
  await loadTrendSeries()
}

onMounted(refreshDashboard)
</script>

<style scoped>
.dashboard-page {
  --dashboard-border: var(--border);
  --dashboard-divider: var(--border);
  --dashboard-text: var(--fg);
  --dashboard-muted: var(--subtle);
  --dashboard-subtle: var(--muted);
  --dashboard-surface: var(--surface);
  --dashboard-surface-subtle: var(--card);
  --dashboard-skeleton: var(--selected, var(--card));
  color: var(--fg);
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}
.dashboard-error, .section-heading, .section-heading a, .details-toggle,
.dashboard-chart-controls, .dashboard-segmented, .model-name {
  display: flex;
  align-items: center;
  gap: 8px;
}
.dashboard-error { color: var(--danger); margin-bottom: 15px; }
.calendar-period { color: var(--subtle); font-size: 12px; margin-top: 8px; }
.calendar-period { display: flex; align-items: center; justify-content: flex-end; gap: 8px; margin-bottom: 10px; }
.calendar-period button { padding: 5px; }
.calendar-period button:disabled { opacity: 0.4; }
.section-heading { justify-content: space-between; flex-wrap: wrap; }
.section-heading h2 { font-size: 15px; font-weight: 600; }
.section-heading a, .details-toggle, .empty { color: var(--subtle); }
.section-heading a:hover, .details-toggle:hover { color: var(--fg); }
section { border-bottom: 1px solid var(--border); padding-block: 21px; }
section:last-child { border: 0; }
.dashboard-metric-grid { display: grid; grid-template-columns: repeat(4,minmax(0,1fr)); padding-block: 26px; }
.dashboard-metric-card { color: var(--subtle); overflow-wrap: anywhere; padding-inline: 25px 10px; }
.dashboard-metric-card:first-child { padding-left: 0; }
.dashboard-metric-card + article { border-left: 1px solid var(--border); }
.dashboard-metric-value, .dashboard-value-skeleton {
  margin-top: 10px;
  font-size: 27px;
  font-weight: 550;
  color: var(--fg);
  line-height: 1.25;
}
.dashboard-value-skeleton { height: 34px; width: 55%; border-radius: 4px; background: var(--card); }
.metric-breakdown { margin-top: 16px; font-size: 12px; }
.dashboard-metric-scope-detail, .dashboard-metric-details div { display: flex; gap: 4px; flex-wrap: wrap; justify-content: space-between; margin-top: 5px; }
.dashboard-metric-details dd, .dashboard-metric-scope-detail strong { color: var(--fg); font-family: ui-monospace, monospace; }
.dashboard-chart-controls { flex-wrap: wrap; min-width: 0; }
.dashboard-segmented { padding: 2px; border: 1px solid var(--border); border-radius: 6px; gap: 2px; }
.dashboard-segmented button { color: var(--subtle); padding: 3px 8px; font-size: 12px; border-radius: 4px; }
.dashboard-segmented .active { background: var(--selected, var(--card)); color: var(--fg); }
.dashboard-select-shell { position: relative; max-width: 100%; }
.dashboard-select-shell select, .dashboard-chart-controls :deep(.dashboard-date-trigger) {
  appearance: none; height: 32px; width: auto; max-width: 100%;
  border: 1px solid var(--border); border-radius: 6px; background: var(--card);
  color: var(--fg); padding: 0 10px; font-size: 12px;
}
.dashboard-select-shell select { padding-right: 27px; }
.dashboard-select-shell svg { position: absolute; top: 8px; right: 7px; pointer-events: none; color: var(--muted); }
i { flex: none; width: 7px; height: 7px; border-radius: 2px; }
.model-table { margin-top: 10px; width: 100%; text-align: right; }
th, td { padding-block: 13px; border-bottom: 1px solid var(--border); }
th { font-size: 12px; color: var(--subtle); font-weight: 400; white-space: nowrap; }
td { font: 12px/20px ui-monospace, monospace; }
th:first-child, td:first-child { text-align: left; width: 36%; }
td:first-child { font-family: inherit; font-size: 14px; font-weight: 500; }
.model-name { overflow-wrap: anywhere; }
.model-name svg { flex: none; }
tr:last-child td { border: 0; }
.model-active { background:var(--card); }
.model-table .spark { padding:4px 10px; text-align:center; }
.spark .dashboard-sparkline { margin:auto; height:24px; }
@container (max-width: 870px) {
  .model-table .spark { display:none; }
}
.empty { padding: 24px 0; text-align: center; }
@media (max-width: 840px) {
  .dashboard-metric-grid { grid-template-columns: repeat(2,minmax(0,1fr)); row-gap: 23px; }
  .dashboard-metric-card { padding-inline: 14px 5px; }
  .dashboard-metric-card:nth-child(odd) { padding-left: 0; border: none; }
  .dashboard-metric-value { font-size: 20px; margin-top: 6px; }
  .wide { display: none; }
  th:first-child, td:first-child { width: 48%; }
  td:first-child { font-size: 13px; }
  .dashboard-chart-controls { width: 100%; gap: 5px; }
  .dashboard-chart-controls :deep(.dashboard-date-popover) { left: 0; right: auto; }
}
</style>

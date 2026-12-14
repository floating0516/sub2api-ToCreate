<template>
  <AppLayout>
    <div class="admin-overview">
      <header class="management-heading">
        <h1>{{ t('admin.dashboard.title') }}</h1>
        <div class="flex flex-wrap items-center gap-3">
          <button v-if="canUseBatchImage" class="btn btn-ghost" :title="t('admin.dashboard.batchImageDesc')" @click="router.push('/batch-image')">
            <Icon name="sparkles" size="sm" />{{ t('admin.dashboard.batchImage') }}
          </button>
          <button class="btn btn-ghost" :title="t('admin.dashboard.groupPricingDesc')" @click="router.push('/admin/groups')">
            <Icon name="grid" size="sm" />{{ t('admin.dashboard.groupPricing') }}
          </button>
          <button class="btn btn-secondary" :title="t('common.refresh')" :disabled="chartsLoading" @click="loadDashboardStats">
            <Icon name="refresh" size="sm" :class="{ 'animate-spin': chartsLoading }" />
          </button>
        </div>
      </header>
      <div v-if="loading" class="flex justify-center py-12"><LoadingSpinner /></div>
      <template v-else-if="stats">
        <dl class="overview-kpis">
          <div>
            <dt>{{ t('admin.dashboard.todayRequests') }}</dt>
            <dd>{{ formatNumber(stats.today_requests) }}</dd>
            <small>{{ t('common.total') }} {{ formatNumber(stats.total_requests) }}</small>
          </div>
          <div>
            <dt>{{ t('admin.dashboard.todayTokens') }}</dt>
            <dd>{{ formatTokens(stats.today_tokens) }}</dd>
            <small>{{ t('admin.dashboard.totalTokens') }} {{ formatTokens(stats.total_tokens) }}</small>
          </div>
          <div>
            <dt>{{ t('admin.dashboard.performance') }}</dt>
            <dd>{{ formatTokens(stats.rpm) }} <span>RPM</span></dd>
            <small>{{ formatTokens(stats.tpm) }} TPM</small>
          </div>
          <div>
            <dt>{{ t('admin.dashboard.concurrencyNow') }}</dt>
            <dd>{{ concurrency ? formatNumber(concurrency.active) : '—' }}</dd>
            <small v-if="concurrency">{{ t('admin.dashboard.queuedNow') }} {{ formatNumber(concurrency.waiting) }}</small>
            <small v-else>{{ t(monitoringDisabled ? 'admin.dashboard.monitoringOff' : concurrencyLoading ? 'common.loading' : 'admin.dashboard.noSample') }}</small>
          </div>
          <div>
            <dt>{{ t('admin.dashboard.avgResponse') }}</dt>
            <dd>{{ formatDuration(stats.average_duration_ms) }}</dd>
            <small>{{ t('admin.dashboard.activeUsers') }} {{ stats.active_users }}</small>
          </div>
        </dl>

        <div class="overview-charts">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <h2>{{ t('admin.dashboard.tokenUsageTrend') }}</h2>
            <div class="flex flex-wrap items-center gap-2">
              <DateRangePicker v-model:start-date="startDate" v-model:end-date="endDate" @change="onDateRangeChange" />
              <div class="w-28">
                <Select v-model="granularity" :options="granularityOptions" :aria-label="t('admin.dashboard.granularity')" @change="loadChartData" />
              </div>
            </div>
          </div>
          <TrendExplorer :labels="bucketLabels" :series="tokenSeries" :loading="chartsLoading" :title="t('admin.dashboard.tokens')" />

          <dl class="overview-breakdown">
            <div>
              <dt>{{ t('admin.dashboard.apiKeys') }}</dt>
              <dd>{{ stats.total_api_keys }} · {{ stats.active_api_keys }} {{ t('common.active') }}</dd>
            </div>
            <div>
              <dt>{{ t('nav.accounts') }}</dt>
              <dd>{{ stats.total_accounts }} · {{ stats.normal_accounts }} {{ t('common.active') }}
                <span v-if="stats.error_accounts" class="text-[var(--danger)]">{{ stats.error_accounts }} {{ t('common.error') }}</span>
              </dd>
            </div>
            <div>
              <dt>{{ t('admin.dashboard.users') }}</dt>
              <dd>+{{ stats.today_new_users }} · {{ t('common.total') }} {{ formatNumber(stats.total_users) }}</dd>
            </div>
          </dl>
          <div class="overflow-x-auto">
            <table class="w-full text-right text-xs">
              <thead><tr>
                <th class="text-left">{{ t('admin.dashboard.timeRange') }}</th>
                <th>{{ t('admin.dashboard.actual') }}</th>
                <th>{{ t('admin.dashboard.accountCost') }}</th>
                <th>{{ t('admin.dashboard.standard') }}</th>
              </tr></thead>
              <tbody class="font-mono">
                <tr><td class="text-left font-sans">{{ t('dates.today') }}</td>
                  <td>${{ formatCost(stats.today_actual_cost) }}</td><td>${{ formatCost(stats.today_account_cost) }}</td><td>${{ formatCost(stats.today_cost) }}</td>
                </tr>
                <tr><td class="text-left font-sans">{{ t('common.total') }}</td>
                  <td>${{ formatCost(stats.total_actual_cost) }}</td><td>${{ formatCost(stats.total_account_cost) }}</td><td>${{ formatCost(stats.total_cost) }}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="overview-secondary">
            <ModelDistributionChart
              :model-stats="modelStats"
              :enable-ranking-view="true"
              :ranking-items="rankingItems"
              :ranking-total-actual-cost="rankingTotalActualCost"
              :ranking-total-requests="rankingTotalRequests"
              :ranking-total-tokens="rankingTotalTokens"
              :loading="chartsLoading"
              :ranking-loading="rankingLoading"
              :ranking-error="rankingError"
              :start-date="startDate"
              :end-date="endDate"
              @ranking-click="goToUserUsage"
            />
            <TokenUsageTrend :trend-data="trendData" :loading="chartsLoading" />
          </div>

          <!-- User Usage Trend (Full Width) -->
          <div class="card p-4">
            <div class="mb-4 flex items-center justify-between gap-3">
              <h3 class="text-sm font-semibold text-gray-900 dark:text-white">{{ t('admin.dashboard.recentUsage') }} (Top 12)</h3>
              <div class="flex gap-1" role="group" :aria-label="t('admin.dashboard.recentUsage')">
                <button v-for="metric in (['tokens', 'actual_cost'] as const)" :key="metric" type="button"
                  class="rounded px-2 py-1 text-xs" :class="userTrendMetric === metric ? 'bg-blue-600 text-white' : 'text-gray-600 dark:text-gray-300'"
                  :aria-pressed="userTrendMetric === metric" @click="setUserTrendMetric(metric)">
                  {{ t(metric === 'tokens' ? 'admin.dashboard.tokens' : 'admin.dashboard.actualSpending') }}
                </button>
              </div>
            </div>
            <div class="h-64">
              <div v-if="userTrendLoading" class="flex h-full items-center justify-center">
                <LoadingSpinner size="md" />
              </div>
              <Line
                v-else-if="userTrendChartData"
                :key="isDarkMode ? 'dark' : 'light'"
                :data="userTrendChartData"
                :options="lineOptions"
              />
              <div
                v-else
                class="flex h-full items-center justify-center text-sm text-gray-500 dark:text-gray-400"
              >
                {{ t('admin.dashboard.noDataAvailable') }}
              </div>
            </div>
          </div>
        </div>
      </template>
    </div>
  </AppLayout>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useDocumentVisibility, useIntervalFn } from '@vueuse/core'
import { useAdminSettingsStore } from '@/stores/adminSettings'
import { getConcurrencyStats } from '@/api/admin/ops'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useAppStore } from '@/stores/app'

const { t } = useI18n()
import { adminAPI } from '@/api/admin'
import type {
  DashboardStats,
  TrendDataPoint,
  ModelStat,
  UserUsageTrendPoint,
  UserSpendingRankingItem
} from '@/types'
import AppLayout from '@/components/layout/AppLayout.vue'
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'
import Icon from '@/components/icons/Icon.vue'
import DateRangePicker from '@/components/common/DateRangePicker.vue'
import Select from '@/components/common/Select.vue'
import ModelDistributionChart from '@/components/charts/ModelDistributionChart.vue'
import TokenUsageTrend from '@/components/charts/TokenUsageTrend.vue'
import TrendExplorer from '@/components/user/dashboard/TrendExplorer.vue'
import { dashboardModelTrendPalette } from '@/components/user/dashboard/dashboardActivityTheme'
import { useBatchImageAccess } from '@/composables/useBatchImageAccess'
import { useHtmlDarkMode } from '@/composables/useHtmlDarkMode'
import { activityAxisColor, activityGridColor } from '@/components/user/dashboard/dashboardActivityTheme'

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  Filler
} from 'chart.js'
import { Line } from 'vue-chartjs'

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  Filler
)

const appStore = useAppStore()
const router = useRouter()
const { canUseBatchImage, refreshBatchImageAccess } = useBatchImageAccess()
const stats = ref<DashboardStats | null>(null)
const settings = useAdminSettingsStore()
const visibility = useDocumentVisibility()
const monitoringDisabled = computed(() => !settings.opsMonitoringEnabled || !settings.opsRealtimeMonitoringEnabled)
const concurrency = ref<{ active: number; waiting: number } | null>(null)
const concurrencyLoading = ref(false)

async function refreshConcurrency() {
  if (visibility.value !== 'visible' || monitoringDisabled.value || concurrencyLoading.value) return
  concurrencyLoading.value = true
  try {
    const sample = await getConcurrencyStats()
    // Accounts can belong to several groups, but only one platform.
    concurrency.value = sample.enabled && !monitoringDisabled.value
      ? Object.values(sample.platform).reduce((total, platform) => ({
          active: total.active + platform.current_in_use,
          waiting: total.waiting + platform.waiting_in_queue
        }), { active: 0, waiting: 0 })
      : null
  } catch {
    concurrency.value = null
  } finally {
    concurrencyLoading.value = false
  }
}

useIntervalFn(refreshConcurrency, 10_000)
watch([visibility, monitoringDisabled], () => {
  concurrency.value = null
  void refreshConcurrency()
})
const loading = ref(false)
const chartsLoading = ref(false)
const userTrendLoading = ref(false)
const rankingLoading = ref(false)
const rankingError = ref(false)

// Chart data
const trendData = ref<TrendDataPoint[]>([])
const bucketLabels = computed(() => trendData.value.map(point => point.date))
const tokenSeries = computed(() => [
  { label: t('dashboard.overview.inputTokens'), values: trendData.value.map(point => point.input_tokens) },
  { label: t('dashboard.overview.outputTokens'), values: trendData.value.map(point => point.output_tokens) },
  { label: t('usage.cacheCreationTokensLabel'), values: trendData.value.map(point => point.cache_creation_tokens) },
  { label: t('usage.cacheReadTokensLabel'), values: trendData.value.map(point => point.cache_read_tokens) }
].map((row, i) => ({ ...row, color: dashboardModelTrendPalette[i] })))
const modelStats = ref<ModelStat[]>([])
const userTrend = ref<UserUsageTrendPoint[]>([])
const userTrendMetric = ref<'tokens' | 'actual_cost'>('tokens')
const rankingItems = ref<UserSpendingRankingItem[]>([])
const rankingTotalActualCost = ref(0)
const rankingTotalRequests = ref(0)
const rankingTotalTokens = ref(0)
let chartLoadSeq = 0
let usersTrendLoadSeq = 0
let rankingLoadSeq = 0
const rankingLimit = 12

// Helper function to format date in local timezone
const formatLocalDate = (date: Date): string => {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

const getLast24HoursRangeDates = (): { start: string; end: string } => {
  const end = new Date()
  const start = new Date(end.getTime() - 24 * 60 * 60 * 1000)
  return {
    start: formatLocalDate(start),
    end: formatLocalDate(end)
  }
}

// Date range
const granularity = ref<'day' | 'hour'>('hour')
const defaultRange = getLast24HoursRangeDates()
const startDate = ref(defaultRange.start)
const endDate = ref(defaultRange.end)

// Granularity options for Select component
const granularityOptions = computed(() => [
  { value: 'day', label: t('admin.dashboard.day') },
  { value: 'hour', label: t('admin.dashboard.hour') }
])

const isDarkMode = useHtmlDarkMode()

const chartColors = computed(() => ({
  text: activityAxisColor(isDarkMode.value),
  grid: activityGridColor(isDarkMode.value)
}))

// Line chart options (for user trend chart)
const lineOptions = computed(() => ({
  responsive: true,
  maintainAspectRatio: false,
  color: chartColors.value.text,
  interaction: {
    intersect: false,
    mode: 'index' as const
  },
  plugins: {
    legend: {
      position: 'top' as const,
      labels: {
        color: chartColors.value.text,
        usePointStyle: true,
        pointStyle: 'circle',
        padding: 15,
        font: {
          size: 11
        }
      }
    },
    tooltip: {
      itemSort: (a: any, b: any) => {
        const aValue = typeof a?.raw === 'number' ? a.raw : Number(a?.parsed?.y ?? 0)
        const bValue = typeof b?.raw === 'number' ? b.raw : Number(b?.parsed?.y ?? 0)
        return bValue - aValue
      },
      callbacks: {
        label: (context: any) => {
          return `${context.dataset.label}: ${formatUserTrendValue(Number(context.raw))}`
        }
      }
    }
  },
  scales: {
    x: {
      grid: {
        color: chartColors.value.grid
      },
      ticks: {
        color: chartColors.value.text,
        font: {
          size: 10
        }
      }
    },
    y: {
      grid: {
        color: chartColors.value.grid
      },
      ticks: {
        color: chartColors.value.text,
        font: {
          size: 10
        },
        callback: (value: string | number) => formatUserTrendValue(Number(value))
      }
    }
  }
}))

// User trend chart data
const userTrendChartData = computed(() => {
  if (!userTrend.value?.length) return null

  const getDisplayName = (point: UserUsageTrendPoint): string => {
    const username = point.username?.trim()
    if (username) {
      return username
    }

    const email = point.email?.trim()
    if (email) {
      return email
    }

    return t('admin.redeem.userPrefix', { id: point.user_id })
  }

  // Group by user_id to avoid merging different users with the same display name
  const userGroups = new Map<number, { name: string; data: Map<string, number> }>()
  const allDates = new Set<string>()

  userTrend.value.forEach((point) => {
    allDates.add(point.date)
    const key = point.user_id
    if (!userGroups.has(key)) {
      userGroups.set(key, { name: getDisplayName(point), data: new Map() })
    }
    userGroups.get(key)!.data.set(point.date, userTrendMetric.value === 'tokens' ? point.tokens : point.actual_cost)
  })

  const sortedDates = Array.from(allDates).sort()
  const colors = [
    '#3b82f6',
    '#10b981',
    '#f59e0b',
    '#ef4444',
    '#8b5cf6',
    '#ec4899',
    '#aa7149',
    '#f97316',
    '#6366f1',
    '#84cc16',
    '#06b6d4',
    '#a855f7'
  ]

  const datasets = Array.from(userGroups.values()).map((group, idx) => ({
    label: group.name,
    data: sortedDates.map((date) => group.data.get(date) || 0),
    borderColor: colors[idx % colors.length],
    backgroundColor: `${colors[idx % colors.length]}20`,
    fill: false,
    tension: 0.3
  }))

  return {
    labels: sortedDates,
    datasets
  }
})

// Format helpers
const formatUserTrendValue = (value: number): string =>
  userTrendMetric.value === 'tokens' ? formatTokens(value) : `$${formatCost(value)}`

const formatTokens = (value: number | undefined): string => {
  if (value === undefined || value === null) return '0'
  if (value >= 1_000_000_000) {
    return `${(value / 1_000_000_000).toFixed(2)}B`
  } else if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(2)}M`
  } else if (value >= 1_000) {
    return `${(value / 1_000).toFixed(2)}K`
  }
  return value.toLocaleString()
}

const toFiniteNumber = (value: unknown): number => {
  const numberValue = Number(value)
  return Number.isFinite(numberValue) ? numberValue : 0
}

const formatNumber = (value: number | null | undefined): string => {
  return toFiniteNumber(value).toLocaleString()
}

const formatCost = (value: number | null | undefined): string => {
  const safeValue = toFiniteNumber(value)
  if (safeValue >= 1000) {
    return (safeValue / 1000).toFixed(2) + 'K'
  } else if (safeValue >= 1) {
    return safeValue.toFixed(2)
  } else if (safeValue >= 0.01) {
    return safeValue.toFixed(3)
  }
  return safeValue.toFixed(4)
}

const formatDuration = (ms: number): string => {
  if (ms >= 1000) {
    return `${(ms / 1000).toFixed(2)}s`
  }
  return `${Math.round(ms)}ms`
}

const goToUserUsage = (item: UserSpendingRankingItem) => {
  void router.push({
    path: '/admin/usage',
    query: {
      user_id: String(item.user_id),
      start_date: startDate.value,
      end_date: endDate.value
    }
  })
}

// Date range change handler
const onDateRangeChange = (range: {
  startDate: string
  endDate: string
  preset: string | null
}) => {
  // Auto-select granularity based on date range
  const start = new Date(range.startDate)
  const end = new Date(range.endDate)
  const daysDiff = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24))

  // If range is 1 day, use hourly granularity
  if (daysDiff <= 1) {
    granularity.value = 'hour'
  } else {
    granularity.value = 'day'
  }

  loadChartData()
}

// Load data
const loadDashboardSnapshot = async (includeStats: boolean) => {
  const currentSeq = ++chartLoadSeq
  if (includeStats && !stats.value) {
    loading.value = true
  }
  chartsLoading.value = true
  try {
    const response = await adminAPI.dashboard.getSnapshotV2({
      start_date: startDate.value,
      end_date: endDate.value,
      granularity: granularity.value,
      include_stats: includeStats,
      include_trend: true,
      include_model_stats: true,
      include_group_stats: false,
      include_users_trend: false
    })
    if (currentSeq !== chartLoadSeq) return
    if (includeStats && response.stats) {
      stats.value = response.stats
    }
    trendData.value = response.trend || []
    modelStats.value = response.models || []
  } catch (error) {
    if (currentSeq !== chartLoadSeq) return
    appStore.showError(t('admin.dashboard.failedToLoad'))
    console.error('Error loading dashboard snapshot:', error)
  } finally {
    if (currentSeq === chartLoadSeq) {
      loading.value = false
      chartsLoading.value = false
    }
  }
}

const setUserTrendMetric = (metric: 'tokens' | 'actual_cost') => {
  if (userTrendMetric.value === metric) return
  userTrendMetric.value = metric
  userTrend.value = []
  loadUsersTrend()
}

const loadUsersTrend = async () => {
  const currentSeq = ++usersTrendLoadSeq
  userTrendLoading.value = true
  try {
    const response = await adminAPI.dashboard.getUserUsageTrend({
      start_date: startDate.value,
      end_date: endDate.value,
      granularity: granularity.value,
      limit: 12,
      metric: userTrendMetric.value
    })
    if (currentSeq !== usersTrendLoadSeq) return
    userTrend.value = response.trend || []
  } catch (error) {
    if (currentSeq !== usersTrendLoadSeq) return
    console.error('Error loading users trend:', error)
    userTrend.value = []
  } finally {
    if (currentSeq === usersTrendLoadSeq) {
      userTrendLoading.value = false
    }
  }
}

const loadUserSpendingRanking = async () => {
  const currentSeq = ++rankingLoadSeq
  rankingLoading.value = true
  rankingError.value = false
  try {
    const response = await adminAPI.dashboard.getUserSpendingRanking({
      start_date: startDate.value,
      end_date: endDate.value,
      limit: rankingLimit
    })
    if (currentSeq !== rankingLoadSeq) return
    rankingItems.value = response.ranking || []
    rankingTotalActualCost.value = response.total_actual_cost || 0
    rankingTotalRequests.value = response.total_requests || 0
    rankingTotalTokens.value = response.total_tokens || 0
  } catch (error) {
    if (currentSeq !== rankingLoadSeq) return
    console.error('Error loading user spending ranking:', error)
    rankingItems.value = []
    rankingTotalActualCost.value = 0
    rankingTotalRequests.value = 0
    rankingTotalTokens.value = 0
    rankingError.value = true
  } finally {
    if (currentSeq === rankingLoadSeq) {
      rankingLoading.value = false
    }
  }
}

const loadDashboardStats = async () => {
  void refreshConcurrency()
  await Promise.all([
    loadDashboardSnapshot(true),
    loadUsersTrend(),
    loadUserSpendingRanking()
  ])
}

const loadChartData = async () => {
  await Promise.all([
    loadDashboardSnapshot(false),
    loadUsersTrend(),
    loadUserSpendingRanking()
  ])
}

onMounted(() => {
  void refreshBatchImageAccess()
  loadDashboardStats()
})
</script>

<style scoped>
.admin-overview { font-variant-numeric: tabular-nums; }
.overview-kpis, .overview-breakdown {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 18px;
  padding-block: 22px;
  border-bottom: 1px solid var(--border);
}
.overview-kpis dt, .overview-kpis span, .overview-kpis small, .overview-breakdown dt {
  font-size: 12px;
  color: var(--subtle);
}
.overview-kpis dd { font-size: 28px; line-height: 1.25; font-weight: 550; margin-block: 6px; overflow-wrap: anywhere; }
.overview-breakdown { grid-template-columns: repeat(3, minmax(0, 1fr)); border-top: 1px solid var(--border); }
.overview-breakdown dd { font-size: 14px; margin-top: 5px; }
.overview-charts { padding-top: 18px; }
.overview-charts h2 { font-size: 15px; font-weight: 600; }
.overview-charts > * + * { margin-top: 18px; }
.overview-charts th, .overview-charts td { padding: 10px 0 10px 12px; white-space: nowrap; border-bottom: 1px solid var(--border); }
.overview-charts th { font-weight: 500; color: var(--subtle); }
.overview-charts tr > :first-child { padding-left: 0; }
.overview-secondary { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 22px; }
.overview-charts :deep(.card) { border: 0; padding-inline: 0; box-shadow: none; min-width: 0; }
@media (max-width: 1100px) {
  .overview-kpis dd { font-size: 22px; }
}
@media (max-width: 900px) {
  .overview-kpis { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .overview-breakdown, .overview-secondary { grid-template-columns: minmax(0, 1fr); }
  .overview-breakdown div { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; }
}
@media (max-width: 540px) {
  .overview-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .overview-kpis > :last-child { grid-column: 1 / -1; display: flex; align-items: baseline; gap: 12px; }
  .overview-kpis > :last-child small { margin-left: auto; }
}
</style>

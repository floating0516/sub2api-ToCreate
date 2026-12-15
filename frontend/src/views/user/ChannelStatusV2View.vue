<template>
  <AppLayout>
    <div class="monitor-page">
      <header class="page-header monitor-header">
        <div class="monitor-heading">
          <div class="monitor-title-row">
            <h1 class="page-title">{{ t('channelMonitorV2.title') }}</h1>
            <span class="monitor-live-meta">
              <span
                class="monitor-live-dot"
                :class="{ 'is-live': !refreshing && !loadFailed && snapshot?.coverage.data_through }"
              />
              <span v-if="refreshing" class="inline-flex items-center gap-1">
                <LoadingSpinner size="sm" />
                {{ t('channelMonitorV2.updating') }}
              </span>
              <span v-else-if="loadFailed" class="text-[var(--danger)]">{{ t('channelMonitorV2.loadFailed') }}</span>
              <span v-else-if="snapshot?.coverage.data_through">
                {{ t('channelMonitorV2.updatedTo', { time: formatTime(snapshot.coverage.data_through) }) }}
              </span>
              <span v-else>{{ t('common.noData') }}</span>
            </span>
            <span
              v-if="snapshot && !snapshot.coverage.coverage_complete && !bootstrapActive"
              class="badge badge-warning"
            >
              {{ t('channelMonitorV2.partialCoverage') }}
            </span>
            <span
              v-if="bootstrapActive"
              class="badge badge-primary inline-flex items-center gap-1"
            >
              <LoadingSpinner size="sm" />
              {{ t('channelMonitorV2.bootstrap.progress', { percent: bootstrapPercent }) }}
            </span>
          </div>
        </div>

        <div class="monitor-header-controls">
          <div
            class="monitor-segmented"
            role="group"
            :aria-label="t('channelMonitorV2.timeRange')"
          >
            <button
              v-for="option in ranges"
              :key="option.value"
              type="button"
              :class="filter.range === option.value ? 'active' : ''"
              :aria-pressed="filter.range === option.value"
              @click="setRange(option.value)"
            >
              {{ option.label }}
            </button>
          </div>
          <button
            class="btn btn-secondary monitor-refresh-btn"
            type="button"
            :title="t('common.refresh')"
            :disabled="loading"
            @click="reload(false)"
          >
            <Icon name="refresh" size="sm" :class="loading ? 'animate-spin' : ''" />
          </button>
        </div>
      </header>

      <!-- First-upgrade: show only until the recent 24h window is covered -->
      <div
        v-if="bootstrapActive"
        class="monitor-bootstrap"
        role="status"
        aria-live="polite"
      >
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="min-w-0 flex-1">
            <p class="text-[13px] font-medium text-[var(--fg)]">
              {{ t('channelMonitorV2.bootstrap.title') }}
            </p>
            <p class="mt-0.5 text-xs text-[var(--subtle)]">
              {{ t('channelMonitorV2.bootstrap.description') }}
            </p>
          </div>
          <span class="shrink-0 font-mono text-xs tabular-nums text-[var(--subtle)]">
            {{ t('channelMonitorV2.bootstrap.progress', { percent: bootstrapPercent }) }}
          </span>
        </div>
        <div
          class="mt-2.5 h-1.5 overflow-hidden rounded-full bg-[var(--selected)]"
          role="progressbar"
          :aria-valuenow="bootstrapPercent"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-label="t('channelMonitorV2.bootstrap.working')"
        >
          <div
            class="h-full rounded-full bg-[var(--ok)] transition-[width] duration-500 ease-out"
            :style="{ width: `${bootstrapPercent}%` }"
          />
        </div>
      </div>

      <!-- Compact filter bar -->
      <div class="monitor-toolbar">
        <FilterMultiSelect
          v-model="filter.platforms"
          compact
          :label="t('channelMonitorV2.filters.platform')"
          :all-label="t('channelMonitorV2.filters.allPlatforms')"
          :options="platformOptions"
        />
        <FilterMultiSelect
          v-model="selectedGroupIds"
          compact
          :label="t('channelMonitorV2.filters.group')"
          :all-label="t('channelMonitorV2.filters.allGroups')"
          :options="groupOptions"
        />
        <FilterMultiSelect
          v-model="filter.models"
          compact
          :label="t('channelMonitorV2.filters.model')"
          :all-label="t('channelMonitorV2.filters.allModels')"
          :options="modelOptions"
        />
        <button
          type="button"
          class="monitor-clear-btn"
          :disabled="!hasDimensionFilter"
          @click="clearDimensions"
        >
          {{ t('channelMonitorV2.clearFilters') }}
        </button>
      </div>

      <!-- Overview KPI strip: success · TTFT · duration · cache -->
      <section
        v-if="snapshot"
        class="monitor-kpi-grid"
        :aria-label="t('channelMonitorV2.summaryAria')"
      >
        <MetricCell
          :label="t('channelMonitorV2.metrics.successRate')"
          :value="formatPercent(displayedSuccessRate(snapshot.metrics))"
          :detail="t('channelMonitorV2.metrics.errorRateValue', { value: formatPercent(displayedErrorRate(snapshot.metrics)) })"
          :state="snapshot.health.error_rate"
        />
        <MetricCell
          :label="t('channelMonitorV2.metrics.ttftP50')"
          :value="formatMs(snapshot.metrics.ttft.p50_ms)"
          :detail="latencyKpiSecondary(snapshot.metrics.ttft)"
          :title="latencyDetail(snapshot.metrics.ttft)"
          :state="ttftCellState(snapshot.health.ttft, snapshot.metrics.ttft)"
        />
        <MetricCell
          :label="t('channelMonitorV2.metrics.durationP50')"
          :value="formatMs(snapshot.metrics.duration.p50_ms)"
          :detail="latencyKpiSecondary(snapshot.metrics.duration)"
          :title="latencyDetail(snapshot.metrics.duration)"
        />
        <MetricCell
          :label="t('channelMonitorV2.metrics.cacheRate')"
          :value="formatPercent(snapshot.metrics.cache_rate)"
          :detail="t('channelMonitorV2.metrics.cacheDetail')"
          :state="snapshot.health.cache || snapshot.health.overall"
        />
      </section>
      <section
        v-else-if="loading"
        class="monitor-kpi-grid"
        aria-hidden="true"
      >
        <div
          v-for="i in 4"
          :key="i"
          class="monitor-kpi-skeleton"
        >
          <span class="sk-label" />
          <span class="sk-value" />
        </div>
      </section>

      <div class="monitor-matrix-wrap">
        <MonitorStatusMatrix
          v-if="probeMatrixRows.length || !loading"
          :rows="probeMatrixRows"
        />
        <div
          v-else
          class="monitor-matrix-loading"
        >
          <span class="animate-pulse">{{ t('common.loading') }}</span>
        </div>
      </div>

      <section class="monitor-details">
        <div class="monitor-details-header">
          <div>
            <h2>{{ t('channelMonitorV2.usage.title') }}</h2>
            <p>{{ t('channelMonitorV2.usage.description') }}</p>
          </div>
          <nav class="monitor-tabs" role="tablist" :aria-label="t('channelMonitorV2.tabs.aria')">
            <button
              v-for="item in tabs"
              :key="item.value"
              type="button"
              role="tab"
              class="tab"
              :aria-selected="activeTab === item.value"
              :class="activeTab === item.value ? 'tab-active' : ''"
              @click="activeTab = item.value"
            >
              {{ item.label }}
            </button>
          </nav>
        </div>

        <div class="monitor-details-body max-h-[min(52vh,520px)] overflow-auto">
          <div v-if="activeTab === 'models'" class="monitor-table-wrap">
            <table class="monitor-table min-w-[680px]">
              <thead>
                <tr>
                  <th>{{ t('channelMonitorV2.table.platformModel') }}</th>
                  <th>{{ t('channelMonitorV2.metrics.successRate') }}</th>
                  <th>{{ t('channelMonitorV2.metrics.ttftP50') }}</th>
                  <th>{{ t('channelMonitorV2.metrics.durationP50') }}</th>
                  <th>{{ t('channelMonitorV2.metrics.cacheRate') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="row in visibleModelRows"
                  :key="`${row.platform}:${row.model}`"
                  class="cursor-pointer"
                  @click="drillModel(row)"
                >
                  <td>
                    <div class="monitor-model-cell">
                      <span :class="statusDot(row.health)" aria-hidden="true"></span>
                      <div class="min-w-0">
                        <span class="monitor-cell-sub">{{ row.platform }}</span>
                        <strong class="monitor-cell-main">
                          {{ row.model === '__other__' ? t('channelMonitorV2.otherModels') : row.model }}
                        </strong>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span class="monitor-num">{{ formatPercent(displayedSuccessRate(row.metrics)) }}</span>
                    <small class="monitor-sub-num">{{ t('channelMonitorV2.metrics.errorRateValue', { value: formatPercent(displayedErrorRate(row.metrics)) }) }}</small>
                  </td>
                  <td>
                    <span class="monitor-num">{{ formatMs(row.metrics.ttft.p50_ms) }}</span>
                    <small class="monitor-sub-num">{{ latencyDetail(row.metrics.ttft) }}</small>
                  </td>
                  <td>
                    <span class="monitor-num">{{ formatMs(row.metrics.duration.p50_ms) }}</span>
                    <small class="monitor-sub-num">{{ latencyDetail(row.metrics.duration) }}</small>
                  </td>
                  <td>
                    <span class="monitor-num">{{ formatPercent(row.metrics.cache_rate) }}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div v-else-if="activeTab === 'errors'" class="monitor-errors-list">
            <div
              v-for="row in errorRows"
              :key="row.category"
              class="monitor-error-row"
              :class="row.ignored ? 'opacity-60' : ''"
            >
              <button
                type="button"
                class="monitor-error-trigger"
                :aria-expanded="expandedErrors.has(row.category)"
                @click="toggleError(row.category)"
              >
                <span class="flex min-w-0 items-center gap-1.5 truncate text-[var(--fg)]">
                  <span class="truncate font-medium">{{ errorLabel(row.category) }}</span>
                  <span v-if="row.ignored" class="badge badge-gray shrink-0 !px-1.5 !py-0 text-[10px]">{{ t('channelMonitorV2.ignored') }}</span>
                </span>
                <span class="monitor-error-track">
                  <i
                    class="monitor-error-bar"
                    :class="row.ignored ? 'is-ignored' : ''"
                    :style="{ width: `${Math.min(100, Math.max(0, row.rate * 100))}%` }"
                  />
                </span>
                <small class="monitor-error-rate">{{ formatPercent(row.rate) }}</small>
                <Icon name="chevronDown" size="sm" :class="['text-[var(--muted)] transition-transform', expandedErrors.has(row.category) ? 'rotate-180' : '']" />
              </button>
              <div v-if="expandedErrors.has(row.category)" class="monitor-error-details">
                <template v-if="isAdmin && (row.details || []).length">
                  <div
                    v-for="(detail, index) in row.details || []"
                    :key="`${row.category}:${index}:${detail.message}`"
                    class="monitor-error-detail-item"
                  >
                    <div class="mb-1 flex flex-wrap items-center gap-2">
                      <span class="badge badge-gray !px-1.5 !py-0 text-[10px]">{{ detail.platform || '-' }}</span>
                      <span class="truncate font-medium text-[var(--fg)]">{{ detail.model || '-' }}</span>
                      <span v-if="detail.status_code" class="text-[var(--muted)]">{{ t('channelMonitorV2.errorDetail.http', { code: detail.status_code }) }}</span>
                      <span v-if="detail.upstream_status_code" class="text-[var(--muted)]">{{ t('channelMonitorV2.errorDetail.upstream', { code: detail.upstream_status_code }) }}</span>
                      <span class="ml-auto font-mono text-[var(--muted)]">×{{ detail.count }}</span>
                    </div>
                    <p class="break-words leading-relaxed text-[var(--subtle)]">{{ detail.message || detail.error_type || t('channelMonitorV2.errorDetail.noMessage') }}</p>
                  </div>
                </template>
                <p v-else class="text-xs text-[var(--muted)]">{{ t('channelMonitorV2.errorDetail.empty') }}</p>
              </div>
            </div>
          </div>

          <div v-else class="monitor-table-wrap">
            <table class="monitor-table min-w-[640px]">
              <thead>
                <tr>
                  <th class="w-16">{{ t('channelMonitorV2.table.rank') }}</th>
                  <th>{{ t('channelMonitorV2.table.user') }}</th>
                  <th>{{ t('channelMonitorV2.metrics.requestCount') }}</th>
                  <th>{{ t('channelMonitorV2.metrics.successRate') }}</th>
                  <th>{{ t('channelMonitorV2.metrics.ttftP50') }}</th>
                  <th>{{ t('channelMonitorV2.metrics.durationP50') }}</th>
                  <th>{{ t('channelMonitorV2.metrics.cacheRate') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="row in userRows"
                  :key="row.user_id || row.display_label"
                  :class="row.is_self ? 'monitor-self-row' : ''"
                >
                  <td><MonitorRankBadge :rank="row.rank" /></td>
                  <td>
                    <strong class="monitor-cell-main inline-flex items-center gap-2">
                      <span>{{ row.display_label }}</span>
                      <span
                        v-if="row.is_self"
                        class="monitor-self-pill"
                      >{{ t('channelMonitorV2.currentUser') }}</span>
                    </strong>
                  </td>
                  <td>
                    <span class="monitor-num">{{ formatCount(row.metrics.request_count) }}</span>
                    <small class="monitor-sub-num">{{ formatTokenCount(row.metrics.token_count) }}</small>
                  </td>
                  <td>
                    <span class="monitor-num">{{ formatPercent(displayedSuccessRate(row.metrics)) }}</span>
                    <small class="monitor-sub-num">{{ t('channelMonitorV2.metrics.errorRateValue', { value: formatPercent(displayedErrorRate(row.metrics)) }) }}</small>
                  </td>
                  <td>
                    <span class="monitor-num">{{ formatMs(row.metrics.ttft.p50_ms) }}</span>
                    <small class="monitor-sub-num">{{ latencyDetail(row.metrics.ttft) }}</small>
                  </td>
                  <td>
                    <span class="monitor-num">{{ formatMs(row.metrics.duration.p50_ms) }}</span>
                    <small class="monitor-sub-num">{{ latencyDetail(row.metrics.duration) }}</small>
                  </td>
                  <td>
                    <span class="monitor-num">{{ formatPercent(row.metrics.cache_rate) }}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div v-if="tabLoading" class="empty-state py-10 text-sm text-[var(--muted)]">{{ t('common.loading') }}</div>
          <div v-else-if="activeRowsEmpty" class="empty-state py-10">
            <p class="empty-state-title text-sm font-medium text-[var(--fg)]">
              {{
                bootstrapActive
                  ? t('channelMonitorV2.bootstrap.title')
                  : t('channelMonitorV2.empty.title')
              }}
            </p>
            <p class="empty-state-description text-xs text-[var(--subtle)]">
              {{
                bootstrapActive
                  ? t('channelMonitorV2.bootstrap.description')
                  : t('channelMonitorV2.empty.description')
              }}
            </p>
          </div>
        </div>
      </section>
    </div>
  </AppLayout>
</template>

<script setup lang="ts">
import { formatTokenCount } from '@/utils/tokenCount'
import { useI18n } from 'vue-i18n'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppLayout from '@/components/layout/AppLayout.vue'
import Icon from '@/components/icons/Icon.vue'
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'
import FilterMultiSelect from '@/features/channel-monitor-v2/FilterMultiSelect.vue'
import MetricCell from '@/features/channel-monitor-v2/MetricCell.vue'
import MonitorRankBadge from '@/features/channel-monitor-v2/MonitorRankBadge.vue'
import MonitorStatusMatrix from '@/components/user/monitor/MonitorStatusMatrix.vue'
import { useAuthStore } from '@/stores/auth'
import { useAppStore } from '@/stores/app'
import { extractApiErrorMessage } from '@/utils/apiError'
import { list as listChannelMonitorViews, type UserMonitorView } from '@/api/channelMonitor'
import { isChannelMonitorUserRankingHidden } from '@/utils/featureFlags'
import * as api from '@/api/channelMonitorV2'
import type {
  HealthState,
  MonitorDimensions,
  MonitorErrorRow,
  MonitorFilter,
  MonitorHealth,
  MonitorMatrixGroupBy,
  MonitorModelRow,
  MonitorRange,
  MonitorSnapshot,
  MonitorUserRow,
} from '@/api/channelMonitorV2'
import { useChannelMonitorFormat } from '@/composables/useChannelMonitorFormat'
import {
  formatLatencyKpiSecondary,
  formatLatencyPrivacy,
  formatMonitorDateTime,
  formatMonitorMs,
  formatMonitorNumber,
  formatMonitorPercent,
  healthScoreClass,
  monitorDisplayedErrorRate,
  monitorDisplayedSuccessRate,
  monitorErrorCategoryLabel,
  ttftDisplayState,
} from '@/features/channel-monitor-v2/monitorFormat'
import {
  MONITOR_DISPLAY_GROUPS,
  expandDisplayGroupIds,
  parseDisplayGroupKeys,
} from '@/features/channel-monitor-v2/displayGroups'
import { buildProbeMatrixRows } from '@/features/channel-monitor-v2/probeTrend'

type Tab = 'models' | 'errors' | 'users'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const appStore = useAppStore()
const { t, te, locale } = useI18n()
const { statusLabel } = useChannelMonitorFormat()
const isAdmin = computed(() => authStore.isAdmin)
/** Admins always see ranking; users honor the hide-user-ranking system setting. */
const showUserRanking = computed(() => isAdmin.value || !isChannelMonitorUserRankingHidden())

const ranges = computed(() => [
  { value: '90m' as MonitorRange, label: t('channelMonitorV2.ranges.90m') },
  { value: '24h' as MonitorRange, label: t('channelMonitorV2.ranges.24h') },
])
const tabs = computed(() => {
  const items: Array<{ value: Tab; label: string }> = [
    { value: 'models', label: t('channelMonitorV2.tabs.models') },
    { value: 'errors', label: t('channelMonitorV2.tabs.errors') },
  ]
  if (showUserRanking.value) {
    items.push({ value: 'users', label: t('channelMonitorV2.tabs.users') })
  }
  return items
})
const filter = ref({
  range: parseRange(route.query.range),
  platforms: csv(route.query.platform),
  displayGroupKeys: parseDisplayGroupKeys(csv(route.query.group)),
  models: csv(route.query.model),
})
const activeTab = ref<Tab>(parseTab(route.query.tab, showUserRanking.value))
const matrixGroupBy = ref<MonitorMatrixGroupBy>('platform_group')
const dimensions = ref<MonitorDimensions>({ platforms: [], groups: [], models: [] })
const snapshot = ref<MonitorSnapshot | null>(null)
const probeItems = ref<UserMonitorView[]>([])
const modelRows = ref<MonitorModelRow[]>([])
const errorRows = ref<MonitorErrorRow[]>([])
const userRows = ref<MonitorUserRow[]>([])
const loading = ref(false)
const tabLoading = ref(false)
const refreshing = ref(false)
const loadFailed = ref(false)
const expandedErrors = ref(new Set<string>())
let controller: AbortController | null = null
let sequence = 0
let autoRefreshTimer: number | null = null

const hasDimensionFilter = computed(
  () => filter.value.platforms.length + filter.value.displayGroupKeys.length + filter.value.models.length > 0
)
function apiFilter(): MonitorFilter {
  return {
    range: filter.value.range,
    platforms: filter.value.platforms,
    groupIds: expandDisplayGroupIds(filter.value.displayGroupKeys),
    models: filter.value.models,
  }
}
// Full platform catalog (never pruned). Groups/models cascade by selected platforms
// so choosing a platform narrows the other pickers without collapsing platforms.
const platformOptions = computed(() =>
  (dimensions.value.platforms || []).map((item) => ({
    value: item.value,
    label: item.label,
  })),
)
const selectedPlatforms = computed(() => new Set(filter.value.platforms))
const groupOptions = computed(() =>
  MONITOR_DISPLAY_GROUPS
    .filter(
      (group) =>
        selectedPlatforms.value.size === 0 ||
        group.platforms.some((platform) => selectedPlatforms.value.has(platform)),
    )
    .map((group) => ({
      value: group.id,
      label: t(group.labelKey),
    }))
)
const modelOptions = computed(() =>
  (dimensions.value.models || [])
    .filter(
      (item) =>
        selectedPlatforms.value.size === 0 ||
        !item.platform ||
        selectedPlatforms.value.has(item.platform),
    )
    .map((item) => ({
      value: item.value,
      label:
        item.platform && !item.label.includes(item.platform)
          ? `${item.platform} / ${item.label}`
          : item.label,
    }))
)
const selectedGroupIds = computed({
  get: () => filter.value.displayGroupKeys,
  set: (value: string[]) => {
    filter.value.displayGroupKeys = parseDisplayGroupKeys(value)
  },
})
// Soft-prune group/model selections that fall outside the platform cascade.
// Do NOT wipe when options are temporarily empty (loading); only drop invalid ids.
watch(
  [groupOptions, modelOptions],
  () => {
    if (groupOptions.value.length > 0) {
      const allowed = new Set<string>(groupOptions.value.map((item) => item.value))
      const next = filter.value.displayGroupKeys.filter((key) => allowed.has(key))
      if (next.length !== filter.value.displayGroupKeys.length) {
        filter.value.displayGroupKeys = next
      }
    }
    if (modelOptions.value.length > 0) {
      const allowed = new Set(modelOptions.value.map((item) => item.value))
      const next = filter.value.models.filter((model) => allowed.has(model))
      if (next.length !== filter.value.models.length) {
        filter.value.models = next
      }
    }
  },
  { flush: 'post' },
)
const visibleModelRows = computed(() => modelRows.value || [])
const activeRowsEmpty = computed(() =>
  activeTab.value === 'models'
    ? visibleModelRows.value.length === 0
    : activeTab.value === 'errors'
      ? errorRows.value.length === 0
      : userRows.value.length === 0
)
/** First-upgrade backfill toward the recent 24h window; banner hides when backend omits bootstrap. */
const bootstrapActive = computed(() => Boolean(snapshot.value?.coverage?.bootstrap?.active))
const bootstrapPercent = computed(() => {
  const raw = snapshot.value?.coverage?.bootstrap?.progress_percent
  if (typeof raw !== 'number' || Number.isNaN(raw)) return 0
  return Math.min(100, Math.max(0, Math.round(raw)))
})
const probeMatrixRows = computed(() =>
  buildProbeMatrixRows(
    probeItems.value,
    filter.value.range,
    filter.value.displayGroupKeys,
    filter.value.platforms,
    (group) => t(group.labelKey),
    probeStatusLabel,
    t('channelStatus.matrix.noSample'),
  ),
)

function csv(value: unknown) {
  return typeof value === 'string' ? value.split(',').filter(Boolean) : []
}
function parseRange(value: unknown): MonitorRange {
  if (value === '90m' || value === '24h') return value
  if (value === '7d' || value === '30d') return '24h'
  return '90m'
}
function parseTab(value: unknown, allowUsers: boolean): Tab {
  const allowed: Tab[] = allowUsers ? ['models', 'errors', 'users'] : ['models', 'errors']
  return allowed.includes(value as Tab) ? (value as Tab) : 'models'
}
function syncQuery() {
  void router.replace({
    query: {
      range: filter.value.range,
      platform: filter.value.platforms.join(',') || undefined,
      group: filter.value.displayGroupKeys.join(',') || undefined,
      model: filter.value.models.join(',') || undefined,
      group_by: matrixGroupBy.value,
      tab: activeTab.value,
    },
  })
}
/** Dimensions catalog: range only — never re-filtered by platform/group/model selection. */
async function loadDimensions(signal?: AbortSignal, id = sequence) {
  const rangeOnly: MonitorFilter = {
    range: filter.value.range,
    platforms: [],
    groupIds: [],
    models: [],
  }
  const next = await api.getDimensions(rangeOnly, isAdmin.value, signal)
  if (id !== sequence) return
  dimensions.value = next
}

async function loadMetrics(signal?: AbortSignal, id = sequence) {
  const [nextSnapshot, nextProbes] = await Promise.all([
    api.getSnapshot(apiFilter(), isAdmin.value, signal),
    listChannelMonitorViews({ signal }),
  ])
  if (id !== sequence) return
  snapshot.value = nextSnapshot
  loadFailed.value = false
  probeItems.value = nextProbes.items || []
  scheduleAutoRefresh()
  await loadTab(signal, id)
}

async function reload(silent = true) {
  controller?.abort()
  const request = new AbortController()
  controller = request
  const id = ++sequence
  refreshing.value = true
  if (!silent) loading.value = true
  try {
    // Catalog + metrics in parallel; catalog ignores dimension filters so options never shrink.
    await Promise.all([
      loadDimensions(request.signal, id),
      loadMetrics(request.signal, id),
    ])
  } catch (error) {
    if (id === sequence && (error as { name?: string }).name !== 'CanceledError') {
      loadFailed.value = true
      appStore.showError(extractApiErrorMessage(error, t('channelMonitorV2.loadFailed')))
    }
  } finally {
    if (id === sequence) {
      loading.value = false
      tabLoading.value = false
      refreshing.value = false
    }
  }
}

/** When only range changes, still refresh dimensions; dimension filters only re-load metrics. */
async function reloadMetricsOnly(silent = true) {
  controller?.abort()
  const request = new AbortController()
  controller = request
  const id = ++sequence
  refreshing.value = true
  if (!silent) loading.value = true
  try {
    await loadMetrics(request.signal, id)
  } catch (error) {
    if (id === sequence && (error as { name?: string }).name !== 'CanceledError') {
      loadFailed.value = true
      appStore.showError(extractApiErrorMessage(error, t('channelMonitorV2.loadFailed')))
    }
  } finally {
    if (id === sequence) {
      loading.value = false
      tabLoading.value = false
      refreshing.value = false
    }
  }
}
async function loadTab(signal?: AbortSignal, id = sequence) {
  tabLoading.value = true
  try {
    if (activeTab.value === 'models') {
      modelRows.value = (await api.getModels(apiFilter(), isAdmin.value, signal)).items || []
    } else if (activeTab.value === 'errors') {
      errorRows.value = (await api.getErrors(apiFilter(), isAdmin.value, signal)).items || []
    } else if (showUserRanking.value) {
      userRows.value = (await api.getUsers(apiFilter(), isAdmin.value, signal)).items || []
    } else {
      userRows.value = []
    }
  } catch (error) {
    const e = error as { name?: string; code?: string }
    if (e?.name === 'AbortError' || e?.name === 'CanceledError' || e?.code === 'ERR_CANCELED') return
    appStore.showError(extractApiErrorMessage(error, t('channelMonitorV2.detailLoadFailed')))
  } finally {
    if (id === sequence) tabLoading.value = false
  }
}
function setRange(value: MonitorRange) {
  filter.value.range = value
}
function clearDimensions() {
  // Replace arrays so deep watch always fires and metrics reload full window.
  filter.value = {
    ...filter.value,
    platforms: [],
    displayGroupKeys: [],
    models: [],
  }
}
function scheduleAutoRefresh() {
  if (autoRefreshTimer) {
    window.clearInterval(autoRefreshTimer)
    autoRefreshTimer = null
  }
  // Poll faster while first-upgrade bootstrap is filling 90m→30d so the progress bar moves.
  const seconds = bootstrapActive.value
    ? 10
    : snapshot.value?.config?.refresh_interval_seconds || 300
  autoRefreshTimer = window.setInterval(() => {
    if (!loading.value && !refreshing.value) {
      void reload(true)
    }
  }, Math.max(bootstrapActive.value ? 10 : 60, seconds) * 1000)
}
function drillModel(row: MonitorModelRow) {
  filter.value.platforms = [row.platform]
  filter.value.models = [row.model]
}
function displayedSuccessRate(metrics: Parameters<typeof monitorDisplayedSuccessRate>[0]) {
  return monitorDisplayedSuccessRate(metrics)
}
function displayedErrorRate(metrics: Parameters<typeof monitorDisplayedErrorRate>[0]) {
  return monitorDisplayedErrorRate(metrics)
}
function probeStatusLabel(status: string) {
  if (status === 'operational' || status === 'degraded' || status === 'failed' || status === 'error') {
    return statusLabel(status)
  }
  return t('channelStatus.matrix.noSample')
}
function formatCount(value: number | null | undefined) {
  return formatMonitorNumber(value || 0)
}
function formatPercent(value: number) {
  return formatMonitorPercent(value)
}
function formatMs(value: number | null) {
  return formatMonitorMs(value)
}
function ttftCellState(state: HealthState | undefined, metric: { p50_ms: number | null; sample_count?: number }) {
  return ttftDisplayState(state, metric)
}
function latencyDetail(metric: {
  p50_ms: number | null
  p90_ms?: number | null
  p95_ms: number | null
  avg_ms?: number | null
}) {
  return formatLatencyPrivacy(metric.p50_ms, metric.p90_ms, metric.avg_ms, metric.p95_ms)
}
/** KPI secondary: AVG · P90 under the P50 primary value. */
function latencyKpiSecondary(metric: {
  p90_ms?: number | null
  p95_ms: number | null
  avg_ms?: number | null
}) {
  return formatLatencyKpiSecondary(metric.avg_ms, metric.p90_ms, metric.p95_ms)
}
function formatTime(value: string) {
  return formatMonitorDateTime(value, locale.value)
}
function statusDot(health?: MonitorHealth | HealthState) {
  if (!health || typeof health === 'string') {
    return `status-dot health-${health || 'unknown'}`
  }
  // Prefer multi-band score when available; otherwise fall back to the coarse
  // overall state for mixed-version/older payloads.
  const klass =
    health.score != null
      ? healthScoreClass(health, 'overall', 0)
      : `health-${health.overall || 'unknown'}`
  return `status-dot ${klass}`
}
function errorLabel(value: string) {
  const key = `channelMonitorV2.errorCategories.${value}`
  return te(key) ? t(key) : monitorErrorCategoryLabel(value)
}
function toggleError(category: string) {
  const next = new Set(expandedErrors.value)
  if (next.has(category)) next.delete(category)
  else next.add(category)
  expandedErrors.value = next
}

let lastRange: MonitorRange = filter.value.range
watch(
  filter,
  () => {
    syncQuery()
    const rangeChanged = filter.value.range !== lastRange
    lastRange = filter.value.range
    if (rangeChanged) void reload(true)
    else void reloadMetricsOnly(true)
  },
  { deep: true }
)
watch(activeTab, () => {
  syncQuery()
  void loadTab()
})
watch(showUserRanking, (allowed) => {
  if (!allowed && activeTab.value === 'users') {
    activeTab.value = 'models'
  }
})
onMounted(() => void reload(false))
onBeforeUnmount(() => {
  controller?.abort()
  if (autoRefreshTimer) window.clearInterval(autoRefreshTimer)
})
</script>

<style scoped>
.monitor-page {
  color: var(--fg);
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  padding-bottom: 32px;
}

.monitor-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  margin: 0;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--border);
}

.monitor-heading {
  min-width: 0;
}

.monitor-title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.monitor-live-meta {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--muted);
}

.monitor-live-dot {
  background: var(--muted);
  width: 7px;
  height: 7px;
  border-radius: 9999px;
  flex: none;
}

.monitor-live-dot.is-live {
  background: var(--ok);
}

.monitor-header-controls {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.monitor-segmented {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: var(--surface);
}

.monitor-segmented button {
  padding: 4px 10px;
  border-radius: 4px;
  font-size: 12px;
  color: var(--subtle);
  white-space: nowrap;
}

.monitor-segmented button:hover {
  color: var(--fg);
}

.monitor-segmented button.active {
  background: var(--selected, var(--card));
  color: var(--fg);
  font-weight: 500;
}

.monitor-refresh-btn {
  width: 32px;
  height: 32px;
  min-height: 32px;
  padding: 0;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: var(--card);
  color: var(--fg);
  box-shadow: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.monitor-refresh-btn:hover:not(:disabled) {
  background: var(--selected);
}

.monitor-bootstrap {
  padding: 12px 0;
  border-bottom: 1px solid var(--border);
}

.monitor-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 12px 0;
  border-bottom: 1px solid var(--border);
}

.monitor-clear-btn {
  height: 32px;
  padding: 0 10px;
  border-radius: 6px;
  font-size: 12px;
  color: var(--subtle);
  transition: color 0.15s ease, background-color 0.15s ease;
}

.monitor-clear-btn:hover:not(:disabled) {
  color: var(--fg);
  background: var(--card);
}

.monitor-clear-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

/* 4-column hairline KPI strip matching DashboardView */
.monitor-kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  padding-block: 22px;
  border-bottom: 1px solid var(--border);
}

.monitor-kpi-grid :deep(.stat-card) {
  min-height: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
  padding: 0 20px;
}

.monitor-kpi-grid :deep(.stat-card:first-child) {
  padding-left: 0;
}

.monitor-kpi-grid :deep(.stat-card:not(:first-child)) {
  border-left: 1px solid var(--border);
}

.monitor-kpi-skeleton {
  padding: 0 20px;
}

.monitor-kpi-skeleton:first-child {
  padding-left: 0;
}

.monitor-kpi-skeleton + .monitor-kpi-skeleton {
  border-left: 1px solid var(--border);
}

.sk-label {
  display: block;
  width: 68px;
  height: 12px;
  border-radius: 4px;
  background: var(--card);
}

.sk-value {
  display: block;
  width: 96px;
  height: 28px;
  margin-top: 10px;
  border-radius: 4px;
  background: var(--card);
}

.monitor-matrix-wrap {
  border-bottom: 1px solid var(--border);
  padding-block: 21px;
}

.monitor-matrix-loading {
  display: flex;
  min-height: 240px;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  color: var(--muted);
}

.monitor-details {
  padding-top: 21px;
}

.monitor-details-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px 20px;
  border-bottom: 1px solid var(--border);
}

.monitor-details-header h2 {
  font-size: 15px;
  font-weight: 600;
  color: var(--fg);
}

.monitor-details-header p {
  margin-top: 2px;
  margin-bottom: 10px;
  font-size: 12px;
  color: var(--subtle);
}

.monitor-tabs {
  display: flex;
  align-items: center;
  gap: 20px;
  overflow-x: auto;
}

.monitor-tabs .tab {
  padding: 10px 0;
  border: 0;
  border-bottom: 2px solid transparent;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
  color: var(--subtle);
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
}

.monitor-tabs .tab:hover {
  color: var(--fg);
}

.monitor-tabs .tab.tab-active {
  color: var(--fg);
  border-bottom-color: var(--fg);
  background: transparent;
}

.monitor-details-body {
  padding-top: 8px;
}

.monitor-table-wrap {
  width: 100%;
}

.monitor-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
}

.monitor-table th,
.monitor-table td {
  padding: 11px 10px;
  border-bottom: 1px solid var(--border);
  vertical-align: middle;
}

.monitor-table th {
  position: sticky;
  top: 0;
  z-index: 1;
  background: var(--surface);
  font-size: 12px;
  font-weight: 400;
  color: var(--subtle);
  white-space: nowrap;
}

.monitor-table th:first-child,
.monitor-table td:first-child {
  padding-left: 0;
}

.monitor-table th:last-child,
.monitor-table td:last-child {
  padding-right: 0;
  text-align: right;
}

.monitor-table tbody tr:hover td {
  background: var(--card);
}

.monitor-table tbody tr:last-child td {
  border-bottom: 0;
}

.monitor-model-cell {
  display: flex;
  align-items: center;
  gap: 9px;
}

.monitor-cell-sub {
  display: block;
  font-size: 11px;
  color: var(--muted);
  text-transform: uppercase;
}

.monitor-cell-main {
  display: block;
  font-size: 13px;
  font-weight: 500;
  color: var(--fg);
}

.monitor-num {
  display: block;
  font: 12.5px/1.35 ui-monospace, monospace;
  color: var(--fg);
}

.monitor-sub-num {
  display: block;
  font: 11px/1.35 ui-monospace, monospace;
  color: var(--muted);
}

.monitor-self-row td {
  background: var(--card);
}

.monitor-self-pill {
  display: inline-flex;
  align-items: center;
  padding: 1px 6px;
  border-radius: 4px;
  border: 1px solid var(--border);
  background: var(--selected);
  color: var(--fg);
  font-size: 10px;
  font-weight: 500;
}

.monitor-errors-list {
  display: flex;
  flex-direction: column;
}

.monitor-error-row {
  border-bottom: 1px solid var(--border);
  padding: 11px 0;
}

.monitor-error-row:last-child {
  border-bottom: 0;
}

.monitor-error-trigger {
  display: grid;
  width: 100%;
  grid-template-columns: minmax(110px, 210px) 1fr auto auto;
  align-items: center;
  gap: 12px;
  text-align: left;
  font-size: 13px;
}

.monitor-error-track {
  height: 5px;
  overflow: hidden;
  border-radius: 3px;
  background: var(--card);
}

.monitor-error-bar {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: #d9534f;
}

.monitor-error-bar.is-ignored {
  background: var(--muted);
}

.monitor-error-rate {
  width: 54px;
  text-align: right;
  font: 12px ui-monospace, monospace;
  color: var(--subtle);
}

.monitor-error-details {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.monitor-error-detail-item {
  border-radius: 6px;
  border: 1px solid var(--border);
  background: var(--card);
  padding: 8px 10px;
  font-size: 12px;
}

.status-dot {
  display: inline-block;
  height: 7px;
  width: 7px;
  flex: none;
  border-radius: 9999px;
}
/* Multi-stop green → yellow → red score bands */
.health-score10 { background: #19886b; }
.health-score9  { background: #22a06b; }
.health-score8  { background: #4ade80; }
.health-score7  { background: #a3e635; }
.health-score6  { background: #e5b83b; }
.health-score5  { background: #f59e0b; }
.health-score4  { background: #e67e22; }
.health-score3  { background: #ea580c; }
.health-score2  { background: #e05a5a; }
.health-score1  { background: #d9534f; }
.health-score0  { background: #dc2626; }
.health-healthy  { background: #19886b; }
.health-warning  { background: #d99225; }
.health-critical { background: #d9534f; }
.health-unknown  { background: #9ca3af; }

@media (max-width: 840px) {
  .monitor-kpi-grid :deep(.stat-value) {
    font-size: 20px;
    overflow-wrap: anywhere;
  }
  .monitor-kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    row-gap: 18px;
  }
  .monitor-kpi-grid :deep(.stat-card) {
    padding-inline: 12px 6px;
  }
  .monitor-kpi-grid :deep(.stat-card:nth-child(odd)) {
    padding-left: 0;
    border-left: 0;
  }
  .monitor-error-trigger {
    grid-template-columns: minmax(90px, 140px) 1fr auto auto;
    gap: 8px;
  }
}
</style>

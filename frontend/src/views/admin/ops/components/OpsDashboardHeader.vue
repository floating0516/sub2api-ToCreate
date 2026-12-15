<script setup lang="ts">
import { formatTokenCount } from '@/utils/tokenCount'
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Select from '@/components/common/Select.vue'
import { CONCRETE_PLATFORM_OPTIONS } from '@/constants/platforms'
import HelpTooltip from '@/components/common/HelpTooltip.vue'
import BaseDialog from '@/components/common/BaseDialog.vue'
import Icon from '@/components/icons/Icon.vue'
import { adminAPI } from '@/api'
import { opsAPI, type OpsDashboardOverview, type OpsMetricThresholds, type OpsRealtimeTrafficSummary } from '@/api/admin/ops'
import type { OpsRequestDetailsPreset } from './OpsRequestDetailsModal.vue'
import { useAdminSettingsStore } from '@/stores'
import { formatCompactNumber, formatDateTimeLocalInput, formatNumber } from '@/utils/format'
import OpsResources from './OpsResources.vue'

type RealtimeWindow = '1min' | '5min' | '30min' | '1h'

interface Props {
  section?: 'summary' | 'errors' | 'alerts' | 'logs'
  overview?: OpsDashboardOverview | null
  platform: string
  groupId: number | null
  timeRange: string
  queryMode: string
  loading: boolean
  lastUpdated: Date | null
  thresholds?: OpsMetricThresholds | null // 阈值配置
  autoRefreshEnabled?: boolean
  autoRefreshCountdown?: number
  fullscreen?: boolean
  customStartTime?: string | null
  customEndTime?: string | null
}

interface Emits {
  (e: 'update:platform', value: string): void
  (e: 'update:group', value: number | null): void
  (e: 'update:timeRange', value: string): void
  (e: 'update:queryMode', value: string): void
  (e: 'update:customTimeRange', startTime: string, endTime: string): void
  (e: 'refresh'): void
  (e: 'openRequestDetails', preset?: OpsRequestDetailsPreset): void
  (e: 'openErrorDetails', kind: 'request' | 'upstream'): void
  (e: 'openSettings'): void
  (e: 'openAlertRules'): void
  (e: 'enterFullscreen'): void
  (e: 'exitFullscreen'): void
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const { t } = useI18n()
const adminSettingsStore = useAdminSettingsStore()

const realtimeWindow = ref<RealtimeWindow>('1min')

const overview = computed(() => props.overview ?? null)
const summary = computed(() => !props.section || props.section === 'summary')
const showMetrics = computed(() => summary.value || props.section === 'errors')
const showDiagnosis = ref(false)

const REALTIME_WINDOW_MINUTES: Record<RealtimeWindow, number> = {
  '1min': 1,
  '5min': 5,
  '30min': 30,
  '1h': 60
}

const TOOLBAR_RANGE_MINUTES: Record<string, number> = {
  '5m': 5,
  '30m': 30,
  '1h': 60,
  '6h': 6 * 60,
  '24h': 24 * 60
}

const availableRealtimeWindows = computed(() => {
  const toolbarMinutes = TOOLBAR_RANGE_MINUTES[props.timeRange] ?? 60
  return (['1min', '5min', '30min', '1h'] as const).filter((w) => REALTIME_WINDOW_MINUTES[w] <= toolbarMinutes)
})

watch(
  () => props.timeRange,
  () => {
    // The realtime window must be inside the toolbar window; reset to keep UX predictable.
    realtimeWindow.value = '1min'
  }
)

// --- Filters ---

const showCustomTimeRangeDialog = ref(false)
const customStartTimeInput = ref('')
const customEndTimeInput = ref('')

function formatCustomTimeRangeLabel(startTime: string, endTime: string): string {
  const start = new Date(startTime)
  const end = new Date(endTime)
  const formatDate = (d: Date) => {
    const month = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    const hour = String(d.getHours()).padStart(2, '0')
    const minute = String(d.getMinutes()).padStart(2, '0')
    return `${month}-${day} ${hour}:${minute}`
  }
  return `${formatDate(start)} ~ ${formatDate(end)}`
}

const groups = ref<Array<{ id: number; name: string; platform: string }>>([])

const platformOptions = computed(() => [
  { value: '', label: t('admin.ops.workspace.allPlatforms') },
  ...CONCRETE_PLATFORM_OPTIONS
])

const timeRangeOptions = computed(() => [
  { value: '5m', label: t('admin.ops.timeRange.5m') },
  { value: '30m', label: t('admin.ops.timeRange.30m') },
  { value: '1h', label: t('admin.ops.timeRange.1h') },
  { value: '6h', label: t('admin.ops.timeRange.6h') },
  { value: '24h', label: t('admin.ops.timeRange.24h') },
  {
    value: 'custom',
    label: props.timeRange === 'custom' && props.customStartTime && props.customEndTime
      ? `${t('admin.ops.timeRange.custom')} (${formatCustomTimeRangeLabel(props.customStartTime, props.customEndTime)})`
      : t('admin.ops.timeRange.custom')
  }
])

const groupOptions = computed(() => {
  const filtered = props.platform ? groups.value.filter((g) => g.platform === props.platform) : groups.value
  return [{ value: null, label: t('admin.ops.workspace.allGroups') }, ...filtered.map((g) => ({ value: g.id, label: g.name }))]
})

watch(
  () => props.platform,
  (newPlatform) => {
    if (!newPlatform) return
    const currentGroup = groups.value.find((g) => g.id === props.groupId)
    if (currentGroup && currentGroup.platform !== newPlatform) {
      emit('update:group', null)
    }
  }
)

onMounted(async () => {
  try {
    const list = await adminAPI.groups.getAll()
    groups.value = list.map((g) => ({ id: g.id, name: g.name, platform: g.platform }))
  } catch (e) {
    console.error('[OpsDashboardHeader] Failed to load groups', e)
    groups.value = []
  }
})

function handlePlatformChange(val: string | number | boolean | null) {
  emit('update:platform', String(val || ''))
}

function handleGroupChange(val: string | number | boolean | null) {
  if (val === null || val === '' || typeof val === 'boolean') {
    emit('update:group', null)
    return
  }
  const id = typeof val === 'number' ? val : Number.parseInt(String(val), 10)
  emit('update:group', Number.isFinite(id) && id > 0 ? id : null)
}

function handleTimeRangeChange(val: string | number | boolean | null) {
  const newValue = String(val || '1h')
  if (newValue === 'custom') {
    // 初始化为最近1小时
    const now = new Date()
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000)
    customStartTimeInput.value = formatDateTimeLocalInput(oneHourAgo.getTime() / 1000)
    customEndTimeInput.value = formatDateTimeLocalInput(now.getTime() / 1000)
    showCustomTimeRangeDialog.value = true
  } else {
    emit('update:timeRange', newValue)
  }
}

const invalidRange = computed(() => customStartTimeInput.value && customEndTimeInput.value &&
  new Date(customStartTimeInput.value).getTime() >= new Date(customEndTimeInput.value).getTime())

function handleCustomTimeRangeConfirm() {
  if (invalidRange.value) return
  if (!customStartTimeInput.value || !customEndTimeInput.value) return
  const startTime = new Date(customStartTimeInput.value).toISOString()
  const endTime = new Date(customEndTimeInput.value).toISOString()
  // Emit custom time range first so the parent can build correct API params
  // when it reacts to timeRange switching to "custom".
  emit('update:customTimeRange', startTime, endTime)
  emit('update:timeRange', 'custom')
  showCustomTimeRangeDialog.value = false
}

function handleCustomTimeRangeCancel() {
  showCustomTimeRangeDialog.value = false
  // 如果当前不是 custom，不需要做任何事
  // 如果当前是 custom，保持不变
}

function openDetails(preset?: OpsRequestDetailsPreset) {
  emit('openRequestDetails', preset)
}

function openErrorDetails(kind: 'request' | 'upstream') {
  emit('openErrorDetails', kind)
}

// --- Threshold checking helpers ---
type ThresholdLevel = 'normal' | 'warning' | 'critical'

function getSLAThresholdLevel(slaPercent: number | null): ThresholdLevel {
  if (slaPercent == null) return 'normal'
  const threshold = props.thresholds?.sla_percent_min
  if (threshold == null) return 'normal'

  // SLA is "higher is better":
  // - below threshold => critical
  // - within +0.1% buffer => warning
  const warningBuffer = 0.1

  if (slaPercent < threshold) return 'critical'
  if (slaPercent < threshold + warningBuffer) return 'warning'
  return 'normal'
}

function getTTFTThresholdLevel(ttftMs: number | null): ThresholdLevel {
  if (ttftMs == null) return 'normal'
  const threshold = props.thresholds?.ttft_p99_ms_max
  if (threshold == null) return 'normal'
  if (ttftMs >= threshold) return 'critical'
  if (ttftMs >= threshold * 0.8) return 'warning'
  return 'normal'
}

function getRequestErrorRateThresholdLevel(errorRatePercent: number | null): ThresholdLevel {
  if (errorRatePercent == null) return 'normal'
  const threshold = props.thresholds?.request_error_rate_percent_max
  if (threshold == null) return 'normal'
  if (errorRatePercent >= threshold) return 'critical'
  if (errorRatePercent >= threshold * 0.8) return 'warning'
  return 'normal'
}

function getUpstreamErrorRateThresholdLevel(upstreamErrorRatePercent: number | null): ThresholdLevel {
  if (upstreamErrorRatePercent == null) return 'normal'
  const threshold = props.thresholds?.upstream_error_rate_percent_max
  if (threshold == null) return 'normal'
  if (upstreamErrorRatePercent >= threshold) return 'critical'
  if (upstreamErrorRatePercent >= threshold * 0.8) return 'warning'
  return 'normal'
}

const realtimeTrafficSummary = ref<OpsRealtimeTrafficSummary | null>(null)

// A slower query must not replace a newer window or group selection.
watch(
  () => [summary.value, adminSettingsStore.opsRealtimeMonitoringEnabled, realtimeWindow.value, props.platform, props.groupId, props.lastUpdated] as const,
  async ([visible, enabled, window, platform, group], previous, onCleanup) => {
    let active = true
    onCleanup(() => { active = false })
    if (!visible || !enabled || previous?.[2] !== window || previous[3] !== platform || previous[4] !== group) {
      realtimeTrafficSummary.value = null
    }
    if (!visible || !enabled) return
    try {
      const res = await opsAPI.getRealtimeTrafficSummary(window, platform, group)
      if (!active) return
      if (res?.enabled === false) adminSettingsStore.setOpsRealtimeMonitoringEnabledLocal(false)
      realtimeTrafficSummary.value = res?.summary ?? null
    } catch {
      if (active) realtimeTrafficSummary.value = null
    }
  },
  { immediate: true }
)

const slaPercent = computed(() => {
  const v = overview.value?.sla
  if (typeof v !== 'number') return null
  if ((overview.value?.request_count_sla ?? 0) <= 0) return null
  return v * 100
})

const errorRatePercent = computed(() => {
  const v = overview.value?.error_rate
  if (typeof v !== 'number') return null
  return v * 100
})

const upstreamErrorRatePercent = computed(() => {
  const v = overview.value?.upstream_error_rate
  if (typeof v !== 'number') return null
  return v * 100
})

const isSystemIdle = computed(() => {
  const ov = overview.value
  if (!ov) return true
  const qps = ov.qps?.current
  const errorRate = ov.error_rate ?? 0
  return qps === 0 && errorRate === 0 && !ov.upstream_error_rate &&
    ov.system_metrics?.db_ok !== false && ov.system_metrics?.redis_ok !== false
})

const healthScoreValue = computed<number | null>(() => {
  const v = overview.value?.health_score
  return typeof v === 'number' && Number.isFinite(v) ? v : null
})

interface DiagnosisItem {
  type: 'critical' | 'warning' | 'info'
  message: string
  impact: string
  action?: string
}

const diagnosisReport = computed<DiagnosisItem[]>(() => {
  const ov = overview.value
  if (!ov) return []

  const report: DiagnosisItem[] = []


  // Resource diagnostics (highest priority)
  const sm = ov.system_metrics
  if (sm) {
    if (sm.db_ok === false) {
      report.push({
        type: 'critical',
        message: t('admin.ops.diagnosis.dbDown'),
        impact: t('admin.ops.diagnosis.dbDownImpact'),
        action: t('admin.ops.diagnosis.dbDownAction')
      })
    }
    if (sm.redis_ok === false) {
      report.push({
        type: 'warning',
        message: t('admin.ops.diagnosis.redisDown'),
        impact: t('admin.ops.diagnosis.redisDownImpact'),
        action: t('admin.ops.diagnosis.redisDownAction')
      })
    }

    const cpuPct = sm.cpu_usage_percent ?? 0
    if (cpuPct > 90) {
      report.push({
        type: 'critical',
        message: t('admin.ops.diagnosis.cpuCritical', { usage: cpuPct.toFixed(1) }),
        impact: t('admin.ops.diagnosis.cpuCriticalImpact'),
        action: t('admin.ops.diagnosis.cpuCriticalAction')
      })
    } else if (cpuPct > 80) {
      report.push({
        type: 'warning',
        message: t('admin.ops.diagnosis.cpuHigh', { usage: cpuPct.toFixed(1) }),
        impact: t('admin.ops.diagnosis.cpuHighImpact'),
        action: t('admin.ops.diagnosis.cpuHighAction')
      })
    }

    const memPct = sm.memory_usage_percent ?? 0
    if (memPct > 90) {
      report.push({
        type: 'critical',
        message: t('admin.ops.diagnosis.memoryCritical', { usage: memPct.toFixed(1) }),
        impact: t('admin.ops.diagnosis.memoryCriticalImpact'),
        action: t('admin.ops.diagnosis.memoryCriticalAction')
      })
    } else if (memPct > 85) {
      report.push({
        type: 'warning',
        message: t('admin.ops.diagnosis.memoryHigh', { usage: memPct.toFixed(1) }),
        impact: t('admin.ops.diagnosis.memoryHighImpact'),
        action: t('admin.ops.diagnosis.memoryHighAction')
      })
    }
  }

  const ttftP99 = ov.ttft?.p99_ms ?? 0
  if (ttftP99 > 500) {
    report.push({
      type: 'warning',
      message: t('admin.ops.diagnosis.ttftHigh', { ttft: ttftP99.toFixed(0) }),
      impact: t('admin.ops.diagnosis.ttftHighImpact'),
      action: t('admin.ops.diagnosis.ttftHighAction')
    })
  }

  // Error rate diagnostics (adjusted thresholds)
  const upstreamRatePct = (ov.upstream_error_rate ?? 0) * 100
  if (upstreamRatePct > 5) {
    report.push({
      type: 'critical',
      message: t('admin.ops.diagnosis.upstreamCritical', { rate: upstreamRatePct.toFixed(2) }),
      impact: t('admin.ops.diagnosis.upstreamCriticalImpact'),
      action: t('admin.ops.diagnosis.upstreamCriticalAction')
    })
  } else if (upstreamRatePct > 2) {
    report.push({
      type: 'warning',
      message: t('admin.ops.diagnosis.upstreamHigh', { rate: upstreamRatePct.toFixed(2) }),
      impact: t('admin.ops.diagnosis.upstreamHighImpact'),
      action: t('admin.ops.diagnosis.upstreamHighAction')
    })
  }

  const errorPct = (ov.error_rate ?? 0) * 100
  if (errorPct > 3) {
    report.push({
      type: 'critical',
      message: t('admin.ops.diagnosis.errorHigh', { rate: errorPct.toFixed(2) }),
      impact: t('admin.ops.diagnosis.errorHighImpact'),
      action: t('admin.ops.diagnosis.errorHighAction')
    })
  } else if (errorPct > 0.5) {
    report.push({
      type: 'warning',
      message: t('admin.ops.diagnosis.errorElevated', { rate: errorPct.toFixed(2) }),
      impact: t('admin.ops.diagnosis.errorElevatedImpact'),
      action: t('admin.ops.diagnosis.errorElevatedAction')
    })
  }

  // SLA diagnostics
  const slaPct = slaPercent.value
  if (slaPct != null && slaPct < 90) {
    report.push({
      type: 'critical',
      message: t('admin.ops.diagnosis.slaCritical', { sla: slaPct.toFixed(2) }),
      impact: t('admin.ops.diagnosis.slaCriticalImpact'),
      action: t('admin.ops.diagnosis.slaCriticalAction')
    })
  } else if (slaPct != null && slaPct < 98) {
    report.push({
      type: 'warning',
      message: t('admin.ops.diagnosis.slaLow', { sla: slaPct.toFixed(2) }),
      impact: t('admin.ops.diagnosis.slaLowImpact'),
      action: t('admin.ops.diagnosis.slaLowAction')
    })
  }

  // Health score diagnostics (lowest priority)
  if (!isSystemIdle.value && healthScoreValue.value != null) {
    if (healthScoreValue.value < 60) {
      report.push({
        type: 'critical',
        message: t('admin.ops.diagnosis.healthCritical', { score: healthScoreValue.value }),
        impact: t('admin.ops.diagnosis.healthCriticalImpact'),
        action: t('admin.ops.diagnosis.healthCriticalAction')
      })
    } else if (healthScoreValue.value < 90) {
      report.push({
        type: 'warning',
        message: t('admin.ops.diagnosis.healthLow', { score: healthScoreValue.value }),
        impact: t('admin.ops.diagnosis.healthLowImpact'),
        action: t('admin.ops.diagnosis.healthLowAction')
      })
    }
  }

  if (report.length === 0) {
    report.push({
      type: 'info',
      message: isSystemIdle.value ? t('admin.ops.diagnosis.idle') : t('admin.ops.diagnosis.healthy'),
      impact: isSystemIdle.value ? t('admin.ops.diagnosis.idleImpact') : t('admin.ops.diagnosis.healthyImpact')
    })
  }

  return report
})

const status = computed(() => {
  if (diagnosisReport.value.some(d => d.type === 'critical')) return 'critical'
  if (diagnosisReport.value.some(d => d.type === 'warning')) return 'warning'
  if (isSystemIdle.value) return 'idle'
  return healthScoreValue.value == null ? 'unknown' : 'healthy'
})

function compact(value?: number | null) {
  return value == null ? '—' : formatCompactNumber(value)
}

function rate(value?: number | null) {
  if (value == null) return '—'
  return value >= 10000 ? formatCompactNumber(value) : value.toFixed(1)
}

function percent(value: number | null) {
  return value == null ? '—' : value.toFixed(2) + '%'
}

function duration(value?: number | null) {
  if (value == null) return '—'
  return value >= 1000 ? (value / 1000).toFixed(2) + ' s' : Math.round(value) + ' ms'
}

const latencyRows = computed(() => [
  { name: t('admin.ops.workspace.duration'), data: overview.value?.duration, action: () => openDetails({ title: t('admin.ops.latencyDuration'), sort: 'duration_desc' }) },
  { name: t('admin.ops.workspace.firstToken'), data: overview.value?.ttft, action: () => openDetails({ title: t('admin.ops.ttftLabel'), kind: 'success', sort: 'ttft_desc' }) }
])

const metrics = computed(() => {
  const ov = overview.value
  if (!ov) return []
  const requests = {
    label: t('admin.ops.totalRequests'), help: 'totalRequests', value: compact(ov.request_count_total),
    note: formatTokenCount(ov.token_consumed), exact: ov.request_count_total?.toLocaleString() + ' / ' + formatTokenCount(ov.token_consumed, 'exact'),
    action: () => openDetails()
  }
  const sla = {
    label: 'SLA', help: 'sla', value: percent(slaPercent.value), level: getSLAThresholdLevel(slaPercent.value),
    note: t('admin.ops.exceptions') + ' ' + compact(ov.error_count_sla),
    action: () => openDetails({ title: t('admin.ops.requestDetails.title'), kind: 'error' })
  }
  const errors = [
    { label: t('admin.ops.workspace.requestRate'), help: 'errors', value: percent(errorRatePercent.value),
      note: t('admin.ops.errorCount') + ' ' + compact(ov.error_count_sla),
      level: getRequestErrorRateThresholdLevel(errorRatePercent.value), action: () => openErrorDetails('request') },
    { label: t('admin.ops.workspace.upstreamRate'), help: 'upstreamErrors', value: percent(upstreamErrorRatePercent.value),
      note: t('admin.ops.errorCount') + ' ' + compact(ov.upstream_error_count_excl_429_529),
      level: getUpstreamErrorRateThresholdLevel(upstreamErrorRatePercent.value), action: () => openErrorDetails('upstream') }
  ]
  const latency = latencyRows.value.map((row, index) => ({
    label: (index ? 'TTFT' : row.name) + ' P99', help: index ? 'ttft' : 'latency',
    value: duration(row.data?.p99_ms), note: 'P50 ' + duration(row.data?.p50_ms),
    level: index ? getTTFTThresholdLevel(row.data?.p99_ms ?? null) : 'normal', action: row.action
  }))
  const limits = [
    { label: t('admin.ops.workspace.limited'), help: 'errors', value: compact(ov.business_limited_count), note: t('admin.ops.requests'), action: () => openErrorDetails('request') },
    { label: '429 / 529', help: 'upstreamErrors', value: compact((ov.upstream_429_count ?? 0) + (ov.upstream_529_count ?? 0)),
      note: t('admin.ops.upstreamErrors'), action: () => openErrorDetails('upstream') }
  ]
  return [requests, sla, ...(summary.value ? latency : limits), ...errors].map(item => ({ level: 'normal', exact: '', ...item }))
})
</script>

<template>
  <div>
    <div class="ops-titlebar">
      <div class="flex flex-wrap items-center gap-3">
        <h1 class="text-[22px] font-semibold">{{ t('admin.ops.title') }}</h1>
        <button v-if="overview" class="health" type="button" :data-level="status" :title="t('admin.ops.diagnosis.title')" @click="showDiagnosis = true">
          <span class="health-dot" />
          {{ status === 'idle' ? t('admin.ops.idleStatus') : status === 'healthy' ? t('admin.ops.healthyStatus') : status === 'unknown' ? t('common.unknown') : t('admin.ops.riskyStatus') }}
          <span v-if="status !== 'idle' && healthScoreValue != null">{{ healthScoreValue }}</span>
          <Icon name="chevronRight" size="xs" />
        </button>
        <div class="timestamp">
          <span v-if="loading">{{ t('admin.ops.loadingText') }}</span>
          <span v-else-if="lastUpdated" :title="lastUpdated.toLocaleString()">{{ t('admin.ops.workspace.updated') }} {{ lastUpdated.toLocaleTimeString([], { hour12: false }) }}</span>
          <span v-if="autoRefreshEnabled && !loading"> · {{ t('admin.ops.autoRefreshRemaining', { seconds: autoRefreshCountdown }) }}</span>
        </div>
      </div>
      <div class="ops-tools">
        <template v-if="!fullscreen">
          <button type="button" :title="t('admin.ops.alertRules.title')" :aria-label="t('admin.ops.alertRules.title')" @click="emit('openAlertRules')">
            <Icon name="bell" size="sm" /><span>{{ t('admin.ops.alertRules.manage') }}</span>
          </button>
          <button type="button" :title="t('admin.ops.settings.title')" :aria-label="t('admin.ops.settings.title')" @click="emit('openSettings')">
            <Icon name="cog" size="sm" /><span>{{ t('common.settings') }}</span>
          </button>
        </template>
        <button v-if="showMetrics" type="button" :title="t('common.refresh')" :aria-label="t('common.refresh')" :disabled="loading" @click="emit('refresh')">
          <Icon name="refresh" size="sm" :class="{ 'animate-spin': loading }" />
        </button>
        <button v-if="fullscreen" type="button" :title="t('admin.ops.workspace.leave')" :aria-label="t('admin.ops.workspace.leave')" @click="emit('exitFullscreen')">
          <Icon name="x" size="sm" />
        </button>
        <button v-else-if="showMetrics" type="button" :title="t('admin.ops.fullscreen.enter')" :aria-label="t('admin.ops.fullscreen.enter')" @click="emit('enterFullscreen')">
          <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
          </svg>
        </button>
      </div>
    </div>

    <div class="ops-navigation">
      <slot v-if="!fullscreen" name="navigation" />
      <div v-if="showMetrics" class="ops-filters">
        <Select :model-value="platform" :options="platformOptions" :aria-label="t('admin.ops.workspace.allPlatforms')" @update:model-value="handlePlatformChange" />
        <Select :model-value="groupId" :options="groupOptions" :aria-label="t('admin.ops.workspace.allGroups')" @update:model-value="handleGroupChange" />
        <Select :model-value="timeRange" :options="timeRangeOptions" :aria-label="t('admin.ops.systemLogs.timeRange')" @update:model-value="handleTimeRangeChange" />
      </div>
    </div>

    <template v-if="showMetrics">
      <div v-if="overview" class="ops-metrics">
        <div v-for="metric in metrics" :key="metric.help" class="ops-metric">
          <div class="flex items-center gap-1">
            <button type="button" @click="metric.action()">{{ metric.label }} <Icon name="chevronRight" size="xs" /></button>
            <HelpTooltip :content="t('admin.ops.tooltips.' + metric.help)" />
          </div>
          <button type="button" :aria-label="metric.label + ' ' + metric.value" :title="metric.exact || t('admin.ops.requestDetails.details')" @click="metric.action()">
            <strong :data-level="metric.level">{{ metric.value }}</strong>
            <span>{{ metric.note }}</span>
          </button>
        </div>
      </div>
      <p v-else class="py-5 text-sm text-[var(--danger)]" role="status">{{ t('admin.ops.workspace.unavailable') }}</p>
    </template>

    <template v-if="summary">
      <div class="ops-split">
        <div class="traffic-plot"><slot name="throughput" /></div>
        <aside>
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3>{{ t('admin.ops.workspace.traffic') }}</h3>
            <div v-if="adminSettingsStore.opsRealtimeMonitoringEnabled" class="windows" role="group" :aria-label="t('admin.ops.window')">
              <button v-for="w in availableRealtimeWindows" :key="w" type="button" :aria-pressed="w === realtimeWindow" @click="realtimeWindow = w">{{ w }}</button>
            </div>
          </div>
          <table v-if="adminSettingsStore.opsRealtimeMonitoringEnabled" class="ops-table">
            <thead><tr><th><HelpTooltip :content="t('admin.ops.tooltips.qps')" /></th><th>{{ t('admin.ops.current') }}</th><th>{{ t('admin.ops.peak') }}</th><th>{{ t('admin.ops.average') }}</th></tr></thead>
            <tbody>
              <tr v-for="unit in ['qps', 'tps'] as const" :key="unit">
                <th>{{ unit.toUpperCase() }}</th>
                <td v-for="key in ['current', 'peak', 'avg'] as const" :key="key">{{ rate(realtimeTrafficSummary?.[unit]?.[key]) }}</td>
              </tr>
            </tbody>
          </table>
          <p v-else class="my-4 text-xs">{{ t('admin.ops.workspace.disabled') }}</p>
          <div v-if="overview" class="range-average">
            <span>{{ t('admin.ops.workspace.rangeAverage') }}</span>
            <span>{{ rate(overview.qps?.avg) }} QPS</span><span>{{ rate(overview.tps?.avg) }} TPS</span>
          </div>
          <OpsResources v-if="overview" :overview="overview" class="resources" />
        </aside>
      </div>

      <div v-if="overview" class="ops-split timing">
        <div class="latency-plot"><slot name="latency" /></div>
        <aside>
          <h3>{{ t('admin.ops.workspace.latency') }}</h3>
          <table class="ops-table">
            <thead><tr><th>ms</th><th v-for="row in latencyRows" :key="row.name"><button type="button" @click="row.action()">{{ row.name }} <Icon name="chevronRight" size="xs" /></button></th></tr></thead>
            <tbody>
              <tr v-for="key in ['p50_ms', 'p90_ms', 'p95_ms', 'p99_ms', 'avg_ms', 'max_ms'] as const" :key="key">
                <th>{{ key.split('_')[0].toUpperCase() }}</th>
                <td v-for="row in latencyRows" :key="row.name">{{ row.data?.[key] == null ? '—' : row.data[key].toLocaleString() }}</td>
              </tr>
            </tbody>
          </table>
          <div class="speed" data-testid="output-tps-card">
            <div class="flex flex-wrap items-center gap-1">
              <h3>{{ t('admin.ops.outputTps') }}</h3><HelpTooltip :content="t('admin.ops.tooltips.outputTps')" />
              <strong class="ml-auto" data-testid="output-tps-p50">{{ overview.output_tps?.p50?.toFixed(1) ?? '—' }}</strong> tok/s (P50)
            </div>
            <div class="mt-2 flex flex-wrap justify-between gap-1">
              <span v-for="key in ['p5', 'p10', 'avg'] as const" :key="key">{{ key.toUpperCase() }} <strong :data-testid="'output-tps-' + key">{{ overview.output_tps?.[key]?.toFixed(1) ?? '—' }}</strong></span>
              <span data-testid="output-tps-samples">{{ t('admin.ops.outputTpsSamples', { count: overview.output_tps == null ? '—' : formatNumber(overview.output_tps.sample_count) }) }}</span>
            </div>
          </div>
        </aside>
      </div>
    </template>

    <BaseDialog :show="showDiagnosis" :title="t('admin.ops.diagnosis.title')" @close="showDiagnosis = false">
      <p class="text-sm text-[var(--subtle)]">{{ t('admin.ops.healthHelp') }}</p>
      <div v-for="item in diagnosisReport" :key="item.message" class="mt-4 space-y-1 border-t border-[var(--border)] pt-3 text-sm">
        <strong :data-level="item.type">{{ item.message }}</strong>
        <p>{{ item.impact }}</p>
        <p v-if="item.action" class="text-[var(--subtle)]">{{ item.action }}</p>
      </div>
    </BaseDialog>

    <!-- Custom Time Range Dialog -->
    <BaseDialog :show="showCustomTimeRangeDialog" :title="t('admin.ops.timeRange.custom')" width="narrow" @close="handleCustomTimeRangeCancel">
      <div class="space-y-4">
        <div>
          <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            {{ t('admin.ops.customTimeRange.startTime') }}
          </label>
          <input
            v-model="customStartTimeInput"
            type="datetime-local"
            class="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-dark-600 dark:bg-dark-800 dark:text-white"
          />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            {{ t('admin.ops.customTimeRange.endTime') }}
          </label>
          <input
            v-model="customEndTimeInput"
            type="datetime-local"
            class="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-dark-600 dark:bg-dark-800 dark:text-white"
          />
        </div>
        <p v-if="invalidRange" class="text-sm text-[var(--danger)]">{{ t('admin.ops.workspace.invalidRange') }}</p>
        <div class="flex justify-end gap-3 pt-2">
          <button
            type="button"
            class="rounded-lg bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200 dark:bg-dark-700 dark:text-gray-300 dark:hover:bg-dark-600"
            @click="handleCustomTimeRangeCancel"
          >
            {{ t('common.cancel') }}
          </button>
          <button
            type="button"
            class="btn btn-primary"
            :disabled="!!invalidRange || !customStartTimeInput || !customEndTimeInput"
            @click="handleCustomTimeRangeConfirm"
          >
            {{ t('common.confirm') }}
          </button>
        </div>
      </div>
    </BaseDialog>
  </div>
</template>

<style scoped>
.ops-titlebar, .ops-navigation, .ops-tools, .ops-tools button, .health, .windows { display: flex; align-items: center; }
.ops-titlebar, .ops-navigation { justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.ops-titlebar { padding-bottom: 12px; }
.timestamp, .health, .ops-tools, .ops-metric, .speed { color: var(--subtle); font-size: 12px; }
.timestamp, .health, .ops-table { font-variant-numeric: tabular-nums; }
.health, .ops-tools button { gap: 5px; border-radius: 6px; }
.health { padding: 3px 6px; background: var(--card); font-weight: 500; }
.health-dot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
[data-level="healthy"] { color: var(--ok); }
[data-level="critical"] { color: var(--danger); }
[data-level="warning"] { color: var(--accent); }
.ops-tools { gap: 5px; }
.ops-tools button { min-width: 32px; height: 32px; padding-inline: 8px; justify-content: center; }
.ops-tools button:hover, .health:hover { background: var(--border); }
.ops-navigation, .ops-metrics, .ops-split { border-bottom: 1px solid var(--border); }
.ops-filters { display: grid; grid-template-columns: 128px 142px 134px; gap: 6px; margin-bottom: 7px; }
.ops-filters > * { min-width: 0; }
.ops-metrics { display: grid; grid-template-columns: repeat(6, minmax(0,1fr)); padding: 18px 0; gap: 18px 10px; }
.ops-metric button, .ops-table button { display: inline-flex; align-items: center; gap: 2px; text-align: left; }
.ops-metric button:hover, .ops-table button:hover { color: var(--fg); }
.ops-metric > button { flex-direction: column; align-items: start; gap: 6px; margin-top: 6px; width: 100%; }
.ops-metric strong { color: var(--fg); font: 600 23px/1.3 var(--ops-mono); font-variant-numeric: tabular-nums; }
.ops-metric strong[data-level="critical"] { color: var(--danger); }
.ops-metric strong[data-level="warning"] { color: var(--accent); }
.ops-metric:hover strong { text-decoration: underline; text-decoration-color: var(--border); text-underline-offset: 4px; }
.ops-split { display: grid; grid-template-columns: minmax(0, 1fr) minmax(306px, 31%); padding-block: 20px; }
.ops-split > :first-child { padding-right: 22px; min-width: 0; }
.traffic-plot { min-height: 320px; }
.latency-plot { min-height: 260px; }
.ops-split aside { min-width: 0; border-left: 1px solid var(--border); padding-left: 22px; }
h3 { color: var(--fg); font-size: 14px; font-weight: 600; }
.windows { gap: 2px; background: var(--card); padding: 2px; border-radius: 6px; }
.windows button { font: 500 11px/21px var(--ops-mono); padding: 0 6px; color: var(--subtle); border-radius: 4px; }
.windows [aria-pressed="true"] { background: var(--bg); color: var(--fg); box-shadow: 0 0 0 1px var(--border); }
.ops-table { margin-top: 7px; width: 100%; font-size: 12px; text-align: right; }
.ops-table th { color: var(--subtle); font-weight: 500; }
.ops-table th:first-child { text-align: left; }
.ops-table th, .ops-table td { padding: 4px 0; }
.ops-table td { font-family: var(--ops-mono); overflow-wrap: anywhere; }
.ops-table tbody tr:hover { background: var(--card); }
.ops-table td:nth-child(2):not(.timing td) { font-weight: 600; }
.range-average { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 4px; color: var(--subtle); font-size: 12px; margin-top: 6px; }
.range-average span:not(:first-child) { font-family: var(--ops-mono); }
.resources, .speed { padding-top: 14px; margin-top: 14px; border-top: 1px solid var(--border); }
.speed strong { font-family: var(--ops-mono); color: var(--fg); }
@container (max-width: 960px) {
  .ops-metric strong { font-size: 19px; }
  .timestamp { display: none; }
}
@container (max-width: 860px) {
  .ops-navigation { flex-direction: column-reverse; align-items: start; gap: 0; }
  .ops-filters { width: 100%; grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .ops-metrics { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .ops-split { grid-template-columns: minmax(0, 1fr); }
  .ops-split > :first-child { padding-right: 0; }
  .ops-split aside { border: 0; padding: 16px 0 0; }
  .traffic-plot { min-height: 290px; }
}
@container (max-width: 560px) {
  .ops-tools button span { display: none; }
  .ops-tools { gap: 0; }
  .ops-titlebar h1 { font-size: 18px; }
  .ops-metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px 8px; padding: 14px 0; }
  .ops-metric > button { gap: 2px; margin-top: 3px; }
  .ops-metric strong { font-size: 20px; }
  .ops-filters :deep(button) { font-size: 12px; }
}
</style>

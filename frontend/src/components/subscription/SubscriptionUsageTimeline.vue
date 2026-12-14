<template>
  <div v-if="loading || hasUsage" class="space-y-1.5 pt-1">
    <div class="flex items-center justify-between gap-3 text-[11px] leading-4">
      <span class="font-medium text-gray-500 dark:text-dark-400">
        {{ t('userSubscriptions.usageTimeline') }}
      </span>
      <span class="truncate text-right text-gray-400 dark:text-gray-500">
        <template v-if="loading">{{ t('userSubscriptions.timelineLoading') }}</template>
        <template v-else-if="hasUsage">
          {{
            t('userSubscriptions.timelineSummary', {
              amount: formatCurrency(timeline?.total_actual_cost || 0),
              requests: formatNumber(timeline?.total_requests || 0)
            })
          }}
        </template>
        <template v-else>{{ t('userSubscriptions.noUsageInWindow') }}</template>
      </span>
    </div>

    <div
      class="relative grid h-3 gap-px"
      :style="gridStyle"
      :aria-label="t('userSubscriptions.usageTimeline')"
      @mouseleave="activeBucket = null"
    >
      <span
        v-for="bucket in displayBuckets"
        :key="bucket.index"
        class="block h-3 min-w-0 rounded-sm transition-colors"
        :class="bucketClass(bucket)"
        @mouseenter="setActiveBucket(bucket)"
        @click="toggleActiveBucket(bucket)"
      ></span>
      <div
        v-if="activeBucket && activeBucketTooltip"
        class="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 max-w-[220px] -translate-x-1/2 rounded-md bg-gray-900 px-2.5 py-2 text-[11px] leading-4 text-white opacity-95 shadow-lg dark:bg-gray-100 dark:text-gray-900"
      >
        <div class="font-medium">
          {{ activeBucketTooltip.range }}
        </div>
        <div class="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-gray-200 dark:text-gray-600">
          <span>{{ t('userSubscriptions.usageAmount') }}: {{ formatCurrency(activeBucket.actual_cost) }}</span>
          <span>{{ t('userSubscriptions.requests') }}: {{ formatNumber(activeBucket.requests) }}</span>
        </div>
        <div v-if="activeBucketTooltip.relative" class="mt-0.5 text-gray-300 dark:text-gray-500">
          {{ activeBucketTooltip.relative }}
        </div>
      </div>
    </div>

    <div v-if="timeline" class="flex flex-wrap justify-between gap-1 text-[10px] leading-4 text-gray-400 dark:text-gray-500">
      <span>{{ formatEndpoint(timeline.start) }}</span>
      <span v-if="evenBucketQuota > 0" class="font-mono">{{ t('dashboard.charts.bucketQuota') }} {{ formatCurrency(evenBucketQuota) }}</span>
      <span>{{ formatEndpoint(timeline.end) }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatDateOnly, formatDateTime } from '@/utils/format'
import type {
  SubscriptionUsageTimeline,
  SubscriptionUsageTimelineBucket,
  SubscriptionUsageTimelineWindow
} from '@/types'

const props = withDefaults(defineProps<{
  timeline?: SubscriptionUsageTimeline | null
  window: SubscriptionUsageTimelineWindow
  quotaLimit?: number | null
  loading?: boolean
}>(), {
  timeline: null,
  quotaLimit: null,
  loading: false
})

const { t } = useI18n()
const activeBucket = ref<SubscriptionUsageTimelineBucket | null>(null)
const activeBucketTooltip = computed(() => {
  return activeBucket.value ? bucketTooltip(activeBucket.value) : null
})

const defaultBucketCount = computed(() => {
  switch (props.window) {
    case 'weekly':
      return 7
    case 'monthly':
      return 30
    case 'daily':
    default:
      return 24
  }
})

const displayBuckets = computed<SubscriptionUsageTimelineBucket[]>(() => {
  if (props.timeline?.buckets?.length) {
    return props.timeline.buckets
  }

  return Array.from({ length: defaultBucketCount.value }, (_, index) => ({
    index,
    start: '',
    end: '',
    requests: 0,
    actual_cost: 0
  }))
})

const gridStyle = computed(() => ({
  gridTemplateColumns: `repeat(${displayBuckets.value.length}, minmax(0, 1fr))`
}))

const maxBucketCost = computed(() => props.timeline?.max_bucket_cost || 0)

const evenBucketQuota = computed(() => {
  if (!Number.isFinite(props.quotaLimit) || !props.quotaLimit || props.quotaLimit <= 0) {
    return 0
  }

  return props.quotaLimit / defaultBucketCount.value
})

const hasUsage = computed(() => {
  return (props.timeline?.total_actual_cost || 0) > 0 || (props.timeline?.total_requests || 0) > 0
})

function bucketClass(bucket: SubscriptionUsageTimelineBucket): string {
  if (props.loading) {
    return 'animate-pulse bg-gray-200 dark:bg-dark-600'
  }

  if (!bucket.actual_cost || (evenBucketQuota.value <= 0 && maxBucketCost.value <= 0)) {
    return 'bg-gray-100 dark:bg-dark-700'
  }

  const ratio = bucketIntensityRatio(bucket)
  if (ratio >= 1.5) return 'bg-primary-700 dark:bg-primary-400'
  if (ratio >= 0.75) return 'bg-primary-500 dark:bg-primary-300'
  return 'bg-primary-100 dark:bg-primary-900/70'
}

function setActiveBucket(bucket: SubscriptionUsageTimelineBucket) {
  activeBucket.value = bucketTooltip(bucket) ? bucket : null
}

function toggleActiveBucket(bucket: SubscriptionUsageTimelineBucket) {
  if (activeBucket.value?.index === bucket.index) {
    activeBucket.value = null
    return
  }
  setActiveBucket(bucket)
}

function bucketTooltip(bucket: SubscriptionUsageTimelineBucket): { range: string; relative: string | null } | null {
  if (!bucket.start || !bucket.end) return null
  if (isFutureBucket(bucket)) return null

  return {
    range: formatBucketRange(bucket),
    relative: formatBucketRelative(bucket)
  }
}

function bucketIntensityRatio(bucket: SubscriptionUsageTimelineBucket): number {
  if (!bucket.actual_cost) return 0
  if (evenBucketQuota.value > 0) return bucket.actual_cost / evenBucketQuota.value
  if (maxBucketCost.value > 0) return bucket.actual_cost / maxBucketCost.value
  return 0
}

function formatBucketRelative(bucket: SubscriptionUsageTimelineBucket): string | null {
  if (!bucket.actual_cost || evenBucketQuota.value <= 0) return null
  return t('userSubscriptions.timelineBucketRelative', {
    percentage: formatPercentage(bucketIntensityRatio(bucket) * 100)
  })
}

function isFutureBucket(bucket: SubscriptionUsageTimelineBucket): boolean {
  const startTime = Date.parse(bucket.start)
  return Number.isFinite(startTime) && startTime > Date.now()
}

function formatBucketRange(bucket: SubscriptionUsageTimelineBucket): string {
  const start = new Date(bucket.start)
  const end = new Date(bucket.end)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return ''

  const startText = formatDateTime(start, {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  })

  const sameDay = start.toDateString() === end.toDateString()
  const endText = formatDateTime(end, sameDay ? {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  } : {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  })

  return `${startText} - ${endText}`
}

function formatEndpoint(value: string): string {
  if (props.window === 'daily') {
    return formatDateTime(value, {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    })
  }

  return formatDateOnly(value)
}

function formatCurrency(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '$0.00'
  if (value < 0.01) return `$${value.toFixed(4)}`
  return `$${value.toFixed(2)}`
}

function formatNumber(value: number): string {
  return Number.isFinite(value) ? value.toLocaleString() : '0'
}

function formatPercentage(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0%'
  if (value < 10) return `${value.toFixed(1)}%`
  return `${Math.round(value)}%`
}
</script>

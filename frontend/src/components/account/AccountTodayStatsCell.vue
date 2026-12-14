<template>
  <div>
    <!-- Loading state -->
    <div v-if="props.loading && !props.stats" class="space-y-0.5">
      <div class="h-3 w-12 animate-pulse rounded bg-gray-200 dark:bg-gray-700"></div>
      <div class="h-3 w-16 animate-pulse rounded bg-gray-200 dark:bg-gray-700"></div>
      <div class="h-3 w-10 animate-pulse rounded bg-gray-200 dark:bg-gray-700"></div>
    </div>

    <!-- Error state -->
    <div v-else-if="props.error && !props.stats" class="text-xs text-red-500">
      {{ props.error }}
    </div>

    <!-- Stats data -->
    <div v-else-if="props.stats" class="text-xs" :class="compact ? 'today-summary' : 'space-y-0.5'">
      <div v-if="compact" class="flex flex-wrap items-center gap-x-1 text-[11px]">
        <span :title="t('admin.accounts.stats.requests') + ': ' + props.stats.requests">
          {{ t('admin.accounts.stats.compactRequests', { count: formatNumber(props.stats.requests) }) }}
        </span>
        <span :title="t('admin.accounts.stats.tokens') + ': ' + props.stats.tokens">
          {{ formatTokens(props.stats.tokens) }} {{ t('admin.accounts.stats.tokens') }}
        </span>
      </div>
      <!-- Requests -->
      <div v-else class="flex items-center gap-1">
        <span class="text-gray-500 dark:text-gray-400"
          >{{ t('admin.accounts.stats.requests') }}:</span
        >
        <span class="font-medium text-gray-700 dark:text-gray-300">{{
          formatNumber(props.stats.requests)
        }}</span>
      </div>
      <!-- Tokens -->
      <div v-if="!compact" class="flex items-center gap-1">
        <span class="text-gray-500 dark:text-gray-400"
          >{{ t('admin.accounts.stats.tokens') }}:</span
        >
        <span class="font-medium text-gray-700 dark:text-gray-300">{{
          formatTokens(props.stats.tokens)
        }}</span>
      </div>
      <!-- Cost (Account) -->
      <div class="flex items-center gap-1">
        <span class="text-gray-500 dark:text-gray-400">{{ t('usage.accountBilled') }}:</span>
        <span class="font-medium text-emerald-600 dark:text-emerald-400">{{
          formatCurrency(props.stats.cost)
        }}</span>
      </div>
      <!-- Cost (User/API Key) -->
      <div v-if="props.stats.user_cost != null" class="flex items-center gap-1">
        <span class="text-gray-500 dark:text-gray-400">{{ t('usage.userBilled') }}:</span>
        <span class="font-medium text-gray-700 dark:text-gray-300">{{
          formatCurrency(props.stats.user_cost)
        }}</span>
      </div>
      <!-- In the essential view errors are grouped with the account status. -->
      <div
        v-if="!compact && props.stats.upstream_errors != null"
        class="flex items-center gap-1"
        data-testid="today-upstream-errors"
      >
        <span class="text-gray-500 dark:text-gray-400"
          >{{ t('admin.accounts.stats.upstreamErrors') }}:</span
        >
        <span
          :class="[
            'font-medium',
            props.stats.upstream_errors > 0
              ? 'text-red-600 dark:text-red-400'
              : 'text-gray-700 dark:text-gray-300'
          ]"
          >{{ formatNumber(props.stats.upstream_errors) }}</span
        >
      </div>
    </div>

    <!-- No data -->
    <div v-else class="text-xs text-gray-400">-</div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { WindowStats } from '@/types'
import { formatNumber, formatCurrency } from '@/utils/format'

const props = withDefaults(
  defineProps<{
    compact?: boolean
    stats?: WindowStats | null
    loading?: boolean
    error?: string | null
  }>(),
  {
    stats: null,
    loading: false,
    error: null
  }
)

const { t } = useI18n()

// Format large token numbers (e.g., 1234567 -> 1.23M)
const formatTokens = (tokens: number): string => {
  if (tokens >= 1000000) {
    return `${(tokens / 1000000).toFixed(2)}M`
  } else if (tokens >= 1000) {
    return `${(tokens / 1000).toFixed(1)}K`
  }
  return tokens.toString()
}
</script>

<style scoped>
.today-summary { line-height: 16px; font-variant-numeric: tabular-nums; }
.today-summary > div { justify-content: space-between; }
.today-summary > div > span:first-child { font-size: 11px; }
.today-summary > div > span:last-child { white-space: nowrap; margin-left: auto; }
</style>

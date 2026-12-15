<template>
  <slot v-if="!compact" />
  <template v-else>
    <button
      type="button"
      class="usage-details-toggle inline-flex items-center gap-1 rounded text-[11px] text-[var(--subtle)] hover:text-[var(--fg)]"
      aria-haspopup="dialog"
      :aria-label="t('admin.accounts.usageWindow.detailTitle') + ': ' + account.name"
      @click.stop="showDetails"
    >
      {{ t('admin.accounts.usageWindow.details') }}
      <Icon name="chevronRight" size="xs" />
    </button>
    <!-- Keep query results and in-flight credit operations across reopenings. -->
    <BaseDialog
      v-if="visited"
      keep-mounted
      :show="open"
      :title="t('admin.accounts.usageWindow.detailTitle')"
      width="medium"
      close-on-click-outside
      @close="open = false"
    >
      <div class="usage-detail space-y-4 text-sm tabular-nums">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <strong class="break-all font-medium">{{ account.name }}</strong>
          <span class="text-xs text-[var(--subtle)]">{{ account.platform }} · #{{ account.id }}</span>
        </div>
        <div v-if="windows.length" class="window-pair">
          <section v-for="item in windows" :key="item.label" class="min-w-0">
            <UsageProgressBar
              :title="item.progress.resets_at ? t('admin.accounts.usageWindow.resetIn') + ': ' + formatDateTime(item.progress.resets_at) : undefined"
              :label="item.label"
              :color="item.color"
              :utilization="item.progress.utilization"
              :utilization-unknown="item.progress.utilization_unknown"
              :resets-at="item.progress.resets_at"
              :show-now-when-idle="account.platform === 'openai'"
            />
            <dl v-if="item.stats" class="mt-3 grid grid-cols-[auto_1fr] gap-x-2 gap-y-1.5 text-xs">
              <dt>{{ t('admin.accounts.stats.requests') }}</dt>
              <dd>{{ item.stats.requests.toLocaleString() }}</dd>
              <dt>{{ t('admin.accounts.stats.tokens') }}</dt>
              <dd>{{ formatTokenCount(item.stats.tokens) }}</dd>
              <dt>{{ t('usage.accountBilled') }}</dt>
              <dd>${{ item.stats.cost.toFixed(2) }}</dd>
              <template v-if="item.stats.user_cost != null">
                <dt>{{ t('usage.userBilled') }}</dt>
                <dd>${{ item.stats.user_cost.toFixed(2) }}</dd>
              </template>
            </dl>
            <p v-if="item.estimate != null" class="mt-2 text-xs text-[var(--subtle)]" :title="t('admin.accounts.usageWindow.estimatedTotalCostTooltip')">
              {{ t('admin.accounts.usageWindow.estimatedTotalCost', { cost: item.estimate.toFixed(2) }) }}
            </p>
          </section>
        </div>
        <div class="border-t border-[var(--border)] pt-4">
          <h4 class="mb-2 font-medium">{{ t('admin.accounts.usageWindow.quotaActions') }}</h4>
          <div class="quota-controls space-y-2"><slot /></div>
        </div>
      </div>
    </BaseDialog>
  </template>
</template>

<script setup lang="ts">
import { formatTokenCount } from '@/utils/tokenCount'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatDateTime } from '@/utils/format'
import BaseDialog from '@/components/common/BaseDialog.vue'
import Icon from '@/components/icons/Icon.vue'
import UsageProgressBar from './UsageProgressBar.vue'
import type { Account, AccountUsageInfo } from '@/types'

const props = defineProps<{
  account: Account
  compact?: boolean
  usage: AccountUsageInfo | null
  fiveHourEstimate?: number | null
  sevenDayEstimate?: number | null
}>()

const { t } = useI18n()
const open = ref(false)
const visited = ref(false)
function showDetails() {
  visited.value = true
  open.value = true
}

const windows = computed(() => [
  { label: '5h', color: 'indigo' as const, progress: props.usage?.five_hour, estimate: props.fiveHourEstimate },
  { label: '7d', color: 'emerald' as const, progress: props.usage?.seven_day, estimate: props.sevenDayEstimate }
].flatMap(item => item.progress ? [{ ...item, progress: item.progress, stats: item.progress.window_stats }] : []))
</script>

<style scoped>
.window-pair { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 190px), 1fr)); gap: 20px; }
.window-pair dt { color: var(--subtle); }
.window-pair dd { text-align: right; font-family: var(--mono); overflow-wrap: anywhere; }
.window-pair :deep(.usage-window-meter > div) { flex: 1; }
.window-pair :deep(.usage-window-meter > span) { font-size: 12px; width: auto; white-space: nowrap; }
.window-pair :deep(.usage-window-meter > span:last-child:not(:nth-child(3))) { margin-left: 4px; color: var(--subtle); }
.quota-controls :deep(button) {
  min-height: 30px;
  min-width: 30px;
  padding: 4px 8px;
  font-size: 12px;
  gap: 5px;
  border: 1px solid var(--border);
  border-radius: 6px;
}
.quota-controls :deep(button svg) { width: 14px; height: 14px; }
.quota-controls :deep(.quota-action-row),
.quota-controls :deep(.quota-action-row > div) { gap: 4px; }
.quota-controls :deep(.quota-action-row button) { padding-inline: 5px; gap: 3px; white-space: nowrap; }
.quota-controls :deep(.quota-observation) { font-size: 12px; }
</style>

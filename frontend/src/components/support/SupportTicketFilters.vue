<template>
  <div class="ticket-filters">
    <div class="status-filters" role="group" :aria-label="t('support.statistics')">
      <button
        v-for="item in statuses" :key="item.key" type="button"
        :aria-pressed="status === item.key" :disabled="!available"
        :title="totals ? item.label : t('support.statisticsUnavailable')"
        @click="status = item.key"
      >
        <span>{{ item.label }}</span>
        <span class="count" :aria-label="totals ? undefined : t('support.statisticsUnavailable')">{{ totals?.[item.key] ?? '--' }}</span>
      </button>
    </div>
    <fieldset :disabled="!available" class="query" :class="{ 'opacity-60': !available }">
      <label class="min-w-0">
        <span class="sr-only">{{ t('support.searchPlaceholder') }}</span>
        <SearchInput v-model="search" :placeholder="t('support.searchPlaceholder')" />
      </label>
      <Select v-model="type" :options="types" :disabled="!available" :aria-label="t('support.type')" />
      <button type="button" class="btn btn-ghost btn-sm" :disabled="loading" :title="t('common.refresh')" :aria-label="t('common.refresh')" @click="emit('refresh')">
        <Icon name="refresh" size="sm" :class="{ 'animate-spin': loading }" />
      </button>
    </fieldset>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { SupportTicketStats } from '@/api/support'
import SearchInput from '@/components/common/SearchInput.vue'
import Select from '@/components/common/Select.vue'
import Icon from '@/components/icons/Icon.vue'
import { ticketTypeKey } from './ticketPresentation'

const props = defineProps<{ totals: SupportTicketStats | null; available: boolean; loading: boolean; admin?: boolean }>()
const emit = defineEmits<{ refresh: [] }>()
const search = defineModel<string>('search', { required: true })
const type = defineModel<string>('type', { required: true })
const status = defineModel<string>('status', { required: true })
const { t } = useI18n()
const statuses = computed(() => [
  { key: 'all', label: t('support.stats.all') },
  { key: 'pending_agent', label: t('support.stats.pendingAgent') },
  { key: 'pending_user', label: t(props.admin ? 'support.admin.pendingUser' : 'support.stats.pendingUser') },
  { key: 'resolved', label: t('support.stats.resolved') },
  { key: 'closed', label: t('support.stats.closed') },
] as const)
const types = computed(() => [
  { value: 'all', label: t('support.allTypes') },
  ...['pre-sale', 'order', 'after-sale', 'technical', 'other'].map(value => ({ value, label: t(ticketTypeKey(value)) })),
])
</script>

<style scoped>
.ticket-filters, .status-filters, .status-filters button { display: flex; align-items: center; flex-wrap: wrap; }
.ticket-filters { justify-content: space-between; gap: 12px; padding: 16px 0; }
.status-filters { gap: 4px; }
.status-filters button { gap: 7px; padding: 6px 9px; color: var(--subtle); font-size: 13px; border-radius: 6px; }
.status-filters button:hover:not(:disabled), .status-filters [aria-pressed="true"] { background: var(--card); color: var(--fg); }
.status-filters [aria-pressed="true"] { font-weight: 600; }
.count { font: 500 12px ui-monospace, monospace; font-variant-numeric: tabular-nums; }
.status-filters [aria-pressed="true"] .count { color: var(--accent); }
.query { display: grid; grid-template-columns: minmax(0, 212px) 130px 32px; align-items: center; gap: 8px; min-width: 0; }
.query > * { min-width: 0; }
@container (max-width: 950px) {
  .query { width: 100%; grid-template-columns: minmax(0,1fr) minmax(110px, 26%) 32px; }
}
@container (max-width: 580px) {
  .ticket-filters { gap: 10px; padding: 12px 0; }
  .query { gap: 5px; grid-template-columns: minmax(0,1fr) 102px 30px; }
  .status-filters { gap: 2px; }
  .status-filters button { font-size: 12px; gap: 5px; padding: 5px 7px; }
}
</style>

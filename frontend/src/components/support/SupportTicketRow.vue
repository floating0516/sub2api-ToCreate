<template>
  <button
    type="button" data-testid="ticket-row" class="ticket-line w-full min-w-0"
    :class="{ 'for-admin': admin }" @click="emit('open', ticket.id)"
  >
    <span class="ticket-subject min-w-0">
      <h3 class="block truncate break-words text-[13px] font-semibold text-[var(--fg)]" :title="ticket.title">{{ ticket.title }}</h3>
      <span class="mt-1 flex min-w-0 items-center gap-2 text-xs">
        <span class="max-w-[52%] truncate font-mono" :title="ticket.id">{{ ticket.id }}</span>
        <span v-if="ticket.product" class="truncate" :title="ticket.product">{{ ticket.product }}</span>
        <span v-if="ticket.relatedOrderLabel" class="truncate" :title="ticket.relatedOrderLabel">{{ t('support.relatedOrder') }}: {{ ticket.relatedOrderLabel }}</span>
        <span v-else class="min-w-0 flex-1 truncate">{{ ticket.latestMessage || ticket.description }}</span>
      </span>
    </span>
    <span v-if="admin" class="max-w-full truncate font-mono" :title="ticket.requester_id">{{ ticket.requester_id || t('support.notProvided') }}</span>
    <span>{{ ticket.typeLabel || t('support.typeUnavailable') }}</span>
    <span :class="{ 'text-[var(--danger)]': ticket.priority === 'high' }">{{ t(priorityKey(ticket.priority)) }}</span>
    <span class="ticket-status" :data-status="ticket.status">{{ t(admin && ticket.status === 'pending_user' ? 'support.admin.pendingUser' : status.key) }}</span>
    <time class="tabular-nums" :datetime="date ? ticket.updated_at : undefined">{{ date || t('support.notProvided') }}</time>
    <Icon name="chevronRight" size="xs" />
  </button>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '@/components/icons/Icon.vue'
import { priorityKey, ticketDate, ticketStatus, type TicketListItem } from './ticketPresentation'

const props = defineProps<{ ticket: TicketListItem; admin?: boolean }>()
const emit = defineEmits<{ open: [id: string] }>()
const { t, locale } = useI18n()
const status = computed(() => ticketStatus(props.ticket.status))
const date = computed(() => ticketDate(props.ticket.updated_at, locale.value))
</script>

<style scoped>
.ticket-line:hover, .ticket-line:focus-visible { background: var(--card); }
.ticket-status { display: inline-flex; align-items: center; gap: 6px; }
.ticket-status::before { content: ''; flex: 0 0 6px; height: 6px; border-radius: 50%; background: currentColor; }
.ticket-status[data-status="pending_agent"] { color: var(--accent); }
.ticket-status[data-status="pending_user"] { color: var(--fg); }
.ticket-status[data-status="resolved"] { color: var(--ok); }
</style>

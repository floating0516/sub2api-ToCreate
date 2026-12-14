<template>
  <section class="consultation">
    <div class="session-tools">
      <button type="button" class="history-toggle" aria-controls="support-history" :aria-expanded="historyOpen" @click="historyOpen = !historyOpen">
        <Icon name="chat" size="sm" />{{ t('support.conversationHistory') }}
        <Icon name="chevronDown" size="xs" />
      </button>
      <button type="button" data-testid="new-conversation" class="btn btn-secondary gap-1" :disabled="navigationBusy" @click="requestNavigation({ type: 'new' })">
        <Icon name="plus" size="sm" />{{ t('support.newConversation') }}
      </button>
    </div>
    <aside id="support-history" :aria-label="t('support.conversationHistory')" class="history" :class="{ expanded: historyOpen }">
        <div class="mb-2 flex items-center justify-between gap-2">
          <h3 class="text-xs font-medium text-[var(--subtle)]">{{ t('support.conversationHistory') }}</h3>
          <button type="button" data-testid="refresh-history" class="btn btn-ghost btn-sm" :title="t('common.refresh')" :aria-label="t('support.refreshHistory')" :disabled="store.historyLoading" @click="store.loadHistory(store.historyPage)">
            <Icon name="refresh" size="sm" />
          </button>
        </div>
        <p v-if="store.historyError" role="alert" class="mb-3 text-sm text-red-600 dark:text-red-300">{{ t(store.historyError) }}</p>
        <p v-else-if="store.historyLoading && !store.threads?.length" role="status" class="py-4 text-sm text-gray-500">{{ t('common.loading') }}</p>
        <p v-else-if="!store.threads?.length" class="py-4 text-sm text-gray-500 dark:text-gray-400">{{ t('support.noConversations') }}</p>
        <nav v-if="store.threads?.length" :aria-label="t('support.conversationHistory')" class="min-h-0 space-y-1 overflow-y-auto">
          <button v-for="thread in store.threads" :key="thread.thread_id" type="button" data-testid="history-thread" :data-thread-id="thread.thread_id"
            :aria-current="thread.thread_id === store.threadId ? 'page' : undefined" :disabled="navigationBusy"
            class="thread" :title="thread.title || t('support.untitledConversation')"
            @click="requestNavigation({ type: 'select', id: thread.thread_id })">
            <span class="block truncate font-medium">{{ thread.title || t('support.untitledConversation') }}</span>
            <time :datetime="thread.updated_at" class="mt-1 block text-xs tabular-nums text-[var(--subtle)]">{{ historyDate(thread.updated_at) }}</time>
            <span v-if="thread.has_draft" class="mt-2 inline-block rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-800 dark:bg-amber-950 dark:text-amber-200">{{ t('support.pendingDraft') }}</span>
            <span v-else-if="thread.ticket_id" class="mt-2 inline-block text-xs text-emerald-700 dark:text-emerald-300">{{ t('support.created') }}</span>
          </button>
        </nav>
        <div v-if="store.historyPages > 1" class="mt-3 flex items-center justify-between gap-2 text-xs text-gray-500 dark:text-gray-400">
          <button type="button" class="btn btn-ghost btn-sm" :disabled="store.historyLoading || store.historyPage <= 1" @click="store.loadHistory(store.historyPage - 1)">{{ t('support.previousHistoryPage') }}</button>
          <span>{{ store.historyPage }} / {{ store.historyPages }}</span>
          <button type="button" class="btn btn-ghost btn-sm" :disabled="store.historyLoading || store.historyPage >= store.historyPages" @click="store.loadHistory(store.historyPage + 1)">{{ t('support.nextHistoryPage') }}</button>
        </div>
        <p v-if="store.switchError" role="alert" class="mt-3 text-sm text-red-600 dark:text-red-300">{{ t(store.switchError) }}</p>
    </aside>
    <div class="chat-pane">
      <div class="chat-caption">
        <div class="min-w-0">
          <p class="truncate">{{ activeTitle }}</p>
          <p class="mt-1 text-xs font-normal text-[var(--subtle)]">{{ t('support.aiConversationHint') }}</p>
        </div>
        <span v-if="store.turns.length && !busy && !store.error" class="flex shrink-0 items-center gap-1 text-xs text-[var(--subtle)]">
          <Icon name="check" size="xs" />{{ t('support.saved') }}
        </span>
      </div>
      <div ref="conversation" role="log" :aria-label="t('support.conversation')" aria-live="polite" :aria-busy="busy" class="chat-log">
        <div class="chat-content">
          <p v-if="restoring || store.switching" role="status" class="py-12 text-center text-sm text-[var(--subtle)]">{{ t('common.loading') }}</p>
          <div v-else-if="!store.turns.length && !store.error && !store.hasDraft" class="chat-start">
            <img :src="logo" alt="" class="h-9 w-14 object-contain" />
            <h2>{{ t('support.workspace.start') }}</h2>
            <div class="examples">
              <button v-for="key in ['api', 'billing', 'error']" :key="key" type="button"
                :disabled="busy || !!message.trim()" @click="useExample(t('support.workspace.' + key))">
                {{ t('support.workspace.' + key) }} <Icon name="arrowRight" size="sm" />
              </button>
            </div>
          </div>
          <template v-else>
            <article
              v-for="(turn, index) in store.turns"
              :key="`${turn.role}-${turn.client_message_id || turn.reply_to || index}`"
              class="turn" :class="{ mine: turn.role === 'user' }"
            >
              <p class="mb-1 flex items-center gap-1.5 text-xs text-[var(--subtle)]">
                <img v-if="turn.role === 'assistant'" :src="logo" alt="" class="h-5 w-7 object-contain" />
                {{ t(turn.role === 'user' ? 'support.you' : 'support.agent') }}
              </p>
              <div class="answer">
                <p class="whitespace-pre-wrap break-words">{{ turn.content }}</p>
                <div v-if="turn.role === 'assistant' && turn.missing_information?.length" class="mt-3">
                  <p class="font-medium">{{ t('support.missingInformation') }}</p>
                  <ul class="mt-1 list-disc space-y-1 pl-5">
                    <li v-for="item in turn.missing_information" :key="item" class="break-words">{{ item }}</li>
                  </ul>
                </div>
              </div>
            </article>
          </template>
          <p v-if="store.loading" role="status" class="text-sm text-gray-500 dark:text-gray-400">{{ t('support.processing') }}</p>

          <div v-if="store.hasDraft" class="ticket-draft">
          <h3 class="flex items-center gap-2 text-sm font-semibold text-amber-900 dark:text-amber-200"><Icon name="inbox" size="sm" />{{ t('support.ticketDraftTitle') }}</h3>
          <p class="mt-3 break-words text-sm font-medium text-amber-950 dark:text-amber-100">{{ store.draft?.title }}</p>
          <p class="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-amber-800 dark:text-amber-300">{{ store.draft?.description }}</p>
          <dl class="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-amber-800 dark:text-amber-300">
            <div class="min-w-0 break-words"><dt class="inline font-medium">{{ t('support.product') }}: </dt><dd class="inline">{{ store.draft?.product }}</dd></div>
            <div><dt class="inline font-medium">{{ t('support.priority') }}: </dt><dd class="inline">{{ store.draft?.priority }}</dd></div>
          </dl>
          <div class="mt-4 flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              data-testid="confirm-draft"
              class="btn btn-primary justify-center"
              :disabled="busy"
              @click="confirmDraft(true)"
            >
              <Icon name="check" size="sm" class="mr-2" />{{ t('support.confirmTicket') }}
            </button>
            <button type="button" class="btn btn-secondary justify-center" :disabled="busy" @click="confirmDraft(false)">
              {{ t('support.cancelTicket') }}
            </button>
          </div>
        </div>
        <div v-if="store.ticketId" class="mt-4 flex flex-wrap items-center gap-2 text-xs text-[var(--ok)]">
          <span class="break-all">{{ t('support.ticketSubmitted', { id: store.ticketId }) }}</span>
          <button type="button" class="inline-flex items-center gap-1 font-medium" @click="emit('openTicket', store.ticketId)">
            {{ t('support.workspace.viewTicket') }} <Icon name="chevronRight" size="xs" />
          </button>
        </div>
        </div>
      </div>
      <div class="composer-wrap">
        <div v-if="store.error" role="alert" class="mx-5 mb-3 mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
          <Icon name="exclamationCircle" size="sm" class="mt-0.5 shrink-0" />
          <span>{{ t(store.error) }}</span>
          <button
            v-if="store.error === 'support.errors.loadThread'"
            type="button"
            class="ml-auto shrink-0"
            :title="t('common.refresh')"
            :aria-label="t('common.refresh')"
            :disabled="restoring || store.loading"
            @click="emit('refresh')"
          >
            <Icon name="refresh" size="sm" />
          </button>
        </div>
        <form class="composer" @submit.prevent="submit">
          <label for="support-message" class="sr-only">{{ t('support.formDescription') }}</label>
          <textarea
            id="support-message" ref="editor" v-model="message"
            rows="2" maxlength="4000" :disabled="busy" :placeholder="t('support.placeholder')"
            @keydown.ctrl.enter.prevent="submit" @keydown.meta.enter.prevent="submit"
          />
          <div class="flex items-center justify-between gap-2">
            <p class="flex items-start gap-1.5 text-xs leading-5 text-[var(--subtle)]">
              <Icon name="shield" size="sm" class="mt-0.5 shrink-0" />{{ t('support.securityDescription') }}
            </p>
            <button type="submit" class="btn btn-primary shrink-0 gap-1.5" :disabled="busy || !message.trim()">
              {{ t(store.loading ? 'support.processing' : 'support.send') }}<Icon name="arrowRight" size="sm" />
            </button>
          </div>
        </form>
      </div>
    </div>
  </section>
  <ConfirmDialog :show="!!pendingNavigation" :title="t('support.switchConversation')" :message="t('support.discardUnsentMessage')" :confirm-text="t('support.discardAndSwitch')" :cancel-text="t('support.keepEditing')" :confirm-disabled="navigationBusy" @cancel="pendingNavigation = null" @confirm="confirmNavigation" />
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '@/components/icons/Icon.vue'
import ConfirmDialog from '@/components/common/ConfirmDialog.vue'
import { useSupportStore } from '@/stores/support'
import { useAppStore } from '@/stores/app'
import { sanitizeUrl } from '@/utils/url'
import { useAuthStore } from '@/stores/auth'

const props = defineProps<{ restoring: boolean; visible?: boolean }>()
const emit = defineEmits<{ refresh: []; openTicket: [id: string] }>()
const store = useSupportStore()
const appStore = useAppStore()
const authStore = useAuthStore()
const { t, locale } = useI18n()
const message = ref('')
const historyOpen = ref(false)
const editor = ref<HTMLTextAreaElement | null>(null)
const logo = computed(() => sanitizeUrl(appStore.siteLogo || '', { allowRelative: true, allowDataUrl: true }) || '/logo.svg')
const activeTitle = computed(() => store.threads?.find(thread => thread.thread_id === store.threadId)?.title || t('support.aiConsultation'))

function useExample(value: string) {
  if (message.value.trim()) return
  message.value = value
  editor.value?.focus()
}
const conversation = ref<HTMLElement | null>(null)
const navigationBusy = computed(() => props.restoring || store.loading || store.switching)
const busy = computed(() => navigationBusy.value || store.error === 'support.errors.loadThread')
type Navigation = { type: 'new' } | { type: 'select'; id: string }
const pendingNavigation = ref<Navigation | null>(null)

watch(() => authStore.user?.id, () => { message.value = ''; pendingNavigation.value = null }, { flush: 'sync' })
watch(() => store.conversationVersion, () => { message.value = '' })

function historyDate(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? t('support.notProvided') : date.toLocaleString(locale?.value || 'zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}
async function navigate(action: Navigation) {
  const succeeded = action.type === 'new' ? store.startNewThread() : await store.selectThread(action.id)
  if (succeeded) {
    message.value = ''
    historyOpen.value = false
    await nextTick()
    editor.value?.focus()
  }
}
function requestNavigation(action: Navigation) {
  if (navigationBusy.value || (action.type === 'select' && action.id === store.threadId && !store.error)) return
  if (message.value.trim()) pendingNavigation.value = action
  else void navigate(action)
}
async function confirmNavigation() {
  if (!pendingNavigation.value || navigationBusy.value) return
  const action = pendingNavigation.value
  pendingNavigation.value = null
  await navigate(action)
}

async function submit() {
  if (busy.value || !message.value.trim()) return
  const sent = await store.send(message.value)
  if (sent) message.value = ''
}
async function confirmDraft(confirm: boolean) {
  if (busy.value) return
  const succeeded = await store.confirmTicket(confirm)
  if (succeeded) appStore.showSuccess(t(confirm ? 'support.created' : 'support.draftCancelled'))
}
watch(() => [props.visible, store.threadId, store.turns.length, store.hasDraft, store.ticketId], async () => {
  await nextTick()
  if (conversation.value) conversation.value.scrollTop = conversation.value.scrollHeight
})
</script>

<style scoped>
.consultation {
  height: max(500px, calc(100dvh - 202px));
  display: grid; grid-template-columns: 226px minmax(0,1fr);
  grid-template-rows: auto minmax(0,1fr);
}
.session-tools { display: flex; justify-content: space-between; padding: 16px 18px 12px 0; }
.session-tools, .history { border-right: 1px solid var(--border); }
.session-tools .btn { width: 100%; }
.history-toggle { display: none; }
.history { grid-area: 2 / 1; display: flex; min-height: 0; flex-direction: column; padding-right: 16px; }
.thread { text-align: left; width: 100%; padding: 9px 10px; border-radius: 6px; font-size: 13px; }
.thread:hover, .thread[aria-current] { background: var(--card); }
.thread[aria-current] { box-shadow: inset 2px 0 var(--accent); }
.chat-pane { grid-column: 2; grid-row: 1 / 3; display: flex; min-height: 0; min-width: 0; flex-direction: column; padding-left: 24px; }
.chat-caption { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 18px 0 12px; font-size: 13px; font-weight: 500; }
.chat-log { flex: 1; overflow-y: auto; overscroll-behavior: contain; }
.chat-content, .composer-wrap { width: min(100%, 740px); margin: auto; }
.chat-content { min-height: 100%; padding: 16px 8px; display: flex; flex-direction: column; gap: 20px; }
.chat-start { display: flex; flex-direction: column; align-items: center; gap: 14px; margin: auto 0; }
.chat-start h2 { font-weight: 600; font-size: 21px; }
.examples { width: min(100%, 370px); }
.examples button { color: var(--subtle); width: 100%; text-align: left; display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 4px; font-size: 13px; border-bottom: 1px solid var(--border); }
.examples button:hover:not(:disabled) { color: var(--accent); }
.examples button:disabled { opacity: .55; }
.mine { align-self: flex-end; max-width: 86%; }
.mine > p { justify-content: end; }
.answer { font-size: 14px; line-height: 1.75; overflow-wrap: anywhere; }
.mine .answer { padding: 9px 14px; background: var(--card); border-radius: 8px; }
.ticket-draft { padding: 14px 16px; border-left: 2px solid var(--accent); background: var(--card); overflow-wrap: anywhere; }
.composer-wrap { margin-block: 10px 0; }
.composer { padding: 12px 14px; border: 1px solid var(--border); border-radius: 8px; }
.composer:focus-within { border-color: var(--subtle); }
.composer textarea { width: 100%; background: transparent; box-shadow: none; color: var(--fg); border: none; outline: none; padding: 0; resize: vertical; max-height: 18dvh; line-height: 1.6; font-size: 14px; }
@container (max-width: 760px) {
  .consultation { height: max(466px, calc(100dvh - 178px)); grid-template-columns: minmax(0,1fr); grid-template-rows: auto auto minmax(0,1fr); }
  .history-toggle { display: flex; align-items: center; gap: 6px; font-size: 13px; }
  .session-tools { border-right: 0; padding: 10px 0; }
  .session-tools .btn { width: auto; }
  .history { display: none; padding: 0; border: none; max-height: 28dvh; }
  .history.expanded { display: flex; border-bottom: 1px solid var(--border); }
  .chat-pane { grid-area: 3 / 1; padding: 0; }
  .chat-caption { padding: 6px 0; }
  .chat-content { padding-inline: 2px; }
  .chat-start h2 { font-size: 18px; }
  .composer { padding: 10px; }
}
</style>

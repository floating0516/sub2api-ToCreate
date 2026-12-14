import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { reactive } from 'vue'
import type { SupportTurn } from '@/stores/support'
import type { SupportThreadSummary } from '@/api/support'
import ConfirmDialog from '@/components/common/ConfirmDialog.vue'
import SupportConversation from '../SupportConversation.vue'

const support = vi.hoisted(() => ({
  turns: [] as SupportTurn[],
  draft: { title: 'Draft title', description: 'Draft description', product: 'Codex', priority: 'normal' },
  ticketId: null as string | null, error: '', loading: false, hasDraft: true,
  send: vi.fn(), confirmTicket: vi.fn(),
  startNewThread: vi.fn(), selectThread: vi.fn(), loadHistory: vi.fn(),
  threads: [] as SupportThreadSummary[], threadId: null as string | null,
  switching: false, switchError: '', historyError: '', historyLoading: false,
  historyPage: 1, historyPages: 0, conversationVersion: 0,
}))
const app = vi.hoisted(() => ({ showSuccess: vi.fn() }))
const auth = vi.hoisted(() => ({ user: { id: 42 } }))
vi.mock('@/stores/support', () => ({ useSupportStore: () => reactive(support) }))
vi.mock('@/stores/app', () => ({ useAppStore: () => app }))
vi.mock('@/stores/auth', () => ({ useAuthStore: () => reactive(auth) }))
vi.mock('vue-i18n', async (importOriginal) => ({
  ...await importOriginal<typeof import('vue-i18n')>(),
  useI18n: () => ({ t: (key: string) => key, te: (key: string) => key === 'support.reasons.specific_cause_not_established' }),
}))
enableAutoUnmount(afterEach)
const mountConversation = (restoring = false) => mount(SupportConversation, {
  props: { restoring }, global: { stubs: { Icon: true } },
})

beforeEach(() => {
  vi.resetAllMocks()
  support.turns = []
  support.error = ''
  support.loading = false
  support.hasDraft = true
  support.ticketId = null
  support.threads = []
  support.threadId = null
  support.switching = false
  support.switchError = ''
  support.historyError = ''
  support.historyLoading = false
  support.historyPage = 1
  support.historyPages = 0
  support.startNewThread.mockReturnValue(true)
  support.selectThread.mockResolvedValue(true)
  reactive(auth).user = { id: 42 }
})

describe('SupportConversation', () => {
  it('prefills an example without sending it or replacing a draft', async () => {
    support.hasDraft = false
    const wrapper = mountConversation()
    const examples = wrapper.findAll('.examples button')
    await examples[0]!.trigger('click')
    expect(wrapper.get('textarea').element.value).toBe('support.workspace.api')
    expect(examples[1]!.attributes('disabled')).toBeDefined()
    expect(support.send).not.toHaveBeenCalled()
  })

  it('shows history, active selection, draft status and a new conversation action', async () => {
    support.threadId = 'saved-thread'
    support.threads = [{ thread_id: 'saved-thread', title: 'Saved question', status: 'ticket_drafted', has_draft: true, updated_at: '2026-10-07T01:00:00Z' }]
    const wrapper = mountConversation()
    expect(wrapper.get('[data-testid="history-thread"]').attributes('aria-current')).toBe('page')
    expect(wrapper.get('[data-testid="history-thread"]').text()).toContain('support.pendingDraft')
    await wrapper.get('[data-testid="new-conversation"]').trigger('click')
    expect(support.startNewThread).toHaveBeenCalledOnce()
  })

  it('asks before discarding an unsent message and preserves it when cancelled', async () => {
    const wrapper = mountConversation()
    await wrapper.get('textarea').setValue('Unsent question')
    await wrapper.get('[data-testid="new-conversation"]').trigger('click')
    expect(support.startNewThread).not.toHaveBeenCalled()
    expect(wrapper.findComponent(ConfirmDialog).props('show')).toBe(true)
    wrapper.findComponent(ConfirmDialog).vm.$emit('cancel')
    await flushPromises()
    expect((wrapper.get('textarea').element as HTMLTextAreaElement).value).toBe('Unsent question')
    await wrapper.get('[data-testid="new-conversation"]').trigger('click')
    wrapper.findComponent(ConfirmDialog).vm.$emit('confirm')
    await flushPromises()
    expect(support.startNewThread).toHaveBeenCalledOnce()
    expect((wrapper.get('textarea').element as HTMLTextAreaElement).value).toBe('')
  })

  it('disables new conversations while the current request is running', () => {
    support.loading = true
    const wrapper = mountConversation()
    expect(wrapper.get('[data-testid="new-conversation"]').attributes('disabled')).toBeDefined()
  })

  it('only renders the customer-facing answer even for older replies with diagnostics', () => {
    const diagnostics = {
      generation: { mode: 'model' }, tool_events: [{ name: 'search_knowledge', status: 'completed' }],
      evidence_action: 'answer', evidence_reason_code: 'supported',
      citations: [{ source: 'guide.md', excerpt: 'Internal excerpt', version: 'current' }]
    }
    support.turns = [{ role: 'assistant', content: 'Check your quota.', ...diagnostics }]
    const wrapper = mountConversation()
    expect(wrapper.text()).toContain('Check your quota.')
    expect(wrapper.text()).toContain('support.aiConversationHint')
    expect(wrapper.text()).not.toContain('guide.md')
    expect(wrapper.text()).not.toContain('Internal excerpt')
    for (const id of ['agent-steps', 'answer-generation', 'source-link', 'evidence-decision']) {
      expect(wrapper.find(`[data-testid="${id}"]`).exists()).toBe(false)
    }
  })

  it('never reports success when confirmation fails', async () => {
    support.confirmTicket.mockResolvedValueOnce(false)
    const wrapper = mountConversation()
    await wrapper.get('[data-testid="confirm-draft"]').trigger('click')
    await flushPromises()
    expect(app.showSuccess).not.toHaveBeenCalled()
    expect(wrapper.find('[data-testid="confirm-draft"]').exists()).toBe(true)
  })

  it('reports a confirmed successful submission', async () => {
    support.confirmTicket.mockResolvedValueOnce(true)
    const wrapper = mountConversation()
    await wrapper.get('[data-testid="confirm-draft"]').trigger('click')
    await flushPromises()
    expect(support.confirmTicket).toHaveBeenCalledWith(true)
    expect(app.showSuccess).toHaveBeenCalledWith('support.created')
  })

  it('preserves failed input for retry and clears it only after successful sending', async () => {
    support.send.mockResolvedValueOnce(false).mockResolvedValueOnce(true)
    const wrapper = mountConversation()
    await wrapper.get('textarea').setValue('A question for AI')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect((wrapper.get('textarea').element as HTMLTextAreaElement).value).toBe('A question for AI')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect((wrapper.get('textarea').element as HTMLTextAreaElement).value).toBe('')
  })

  it('keeps clarification questions without showing internal reasons', () => {
    support.turns = [{ role: 'assistant', content: 'Need details',
      missing_information: ['Client version', 'Actual endpoint'] }]
    const wrapper = mountConversation()
    expect(wrapper.findAll('li').map((item) => item.text())).toEqual(['Client version', 'Actual endpoint'])
    expect(wrapper.text()).not.toContain('internal_reason')
  })

  it('disables sending and confirmation during restoration', async () => {
    const wrapper = mountConversation(true)
    expect(wrapper.get('[data-testid="confirm-draft"]').attributes('disabled')).toBeDefined()
    expect(wrapper.get('textarea').attributes('disabled')).toBeDefined()
    await wrapper.get('form').trigger('submit')
    expect(support.send).not.toHaveBeenCalled()
  })

  it('clears unsent text when the account changes', async () => {
    const wrapper = mountConversation()
    await wrapper.get('textarea').setValue('Private unsent question')
    reactive(auth).user = { id: 43 }
    await flushPromises()
    expect((wrapper.get('textarea').element as HTMLTextAreaElement).value).toBe('')
  })

  it('disables draft submission after a restore error and offers refresh', async () => {
    support.error = 'support.errors.loadThread'
    const wrapper = mountConversation()
    expect(wrapper.get('[data-testid="confirm-draft"]').attributes('disabled')).toBeDefined()
    await wrapper.get('[aria-label="common.refresh"]').trigger('click')
    expect(wrapper.emitted('refresh')).toHaveLength(1)
    expect(support.confirmTicket).not.toHaveBeenCalled()
  })
})

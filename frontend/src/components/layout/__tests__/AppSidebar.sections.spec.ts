import { mount, RouterLinkStub } from '@vue/test-utils'
import { reactive } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AppSidebar from '../AppSidebar.vue'

const state = vi.hoisted(() => ({
  route: { path: '/keys', name: 'Keys', params: {} },
  auth: { isAdmin: false, isSimpleMode: false },
  app: {} as Record<string, unknown>,
  tour: false,
}))

vi.mock('@/components/common/VersionBadge.vue', () => ({ default: { template: '<span />' } }))
vi.mock('@/utils/siteBillingMode', () => ({ resolveSiteBillingMode: () => 'recharge_and_subscription' }))
vi.mock('vue-router', () => ({
  useRoute: () => state.route,
  useRouter: () => ({ push: vi.fn() }),
}))
vi.mock('vue-i18n', () => ({ useI18n: () => ({ t: (key: string) => key }) }))
vi.mock('@/stores', () => ({
  useAppStore: () => state.app,
  useAuthStore: () => state.auth,
  useAdminSettingsStore: () => ({ customMenuItems: [], fetch: vi.fn(), paymentEnabled: true }),
  useOnboardingStore: () => ({ getDriverInstance: () => state.tour ? {} : null }),
}))
vi.mock('@/composables/useBatchImageAccess', () => ({
  useBatchImageAccess: () => ({ canUseBatchImage: { value: false }, refreshBatchImageAccess: vi.fn() }),
}))
vi.mock('@/utils/featureFlags', () => ({
  FeatureFlags: { quickStartInstaller: 'guide' },
  isFeatureFlagEnabled: (key: string) => key === 'guide',
  makeSidebarFlag: () => () => false,
}))

function sidebar() {
  return mount(AppSidebar, {
    global: { stubs: { RouterLink: RouterLinkStub, VersionBadge: true, Icon: true } },
  })
}

describe('sidebar navigation sections', () => {
  beforeEach(() => {
    state.auth = { isAdmin: false, isSimpleMode: false }
    state.route.path = '/keys'
    state.tour = false
    state.app = reactive({
      sidebarSectionOpen: {},
      cachedPublicSettings: {
        custom_menu_items: [
          { id: 'codex-claude-import', label: 'Quick Start', visibility: 'user', sort_order: 1 },
        ],
      },
    })
  })

  it('leads with the overview, omits empty groups, and restores folds after a search', async () => {
    const view = sidebar()
    expect(view.find('.scope-switch').exists()).toBe(false)
    expect(view.findAll('[data-section]').map(group => group.attributes('data-section'))).toEqual(['api', 'guides'])
    expect(view.get('#sidebar-api .sidebar-link').text()).toContain('dashboard.title')
    expect(view.get('#sidebar-guides').text()).toContain('Quick Start')
    expect(view.get('#sidebar-api [data-tour="sidebar-my-keys"]').text()).toContain('nav.apiKeys')
    const toggle = '[data-section="guides"] .section-trigger'
    await view.get(toggle).trigger('click')
    expect(view.get(toggle).attributes('aria-expanded')).toBe('false')
    await view.get('input[type="search"]').setValue('quick')
    expect(view.get(toggle).attributes('aria-expanded')).toBe('true')
    await view.get('input[type="search"]').setValue('')
    expect(view.get(toggle).attributes('aria-expanded')).toBe('false')
    view.unmount()
  })

  it('chooses the personal menu on a personal URL and lets an admin switch in place', async () => {
    state.auth.isAdmin = true
    const view = sidebar()
    expect(view.get('.scope-switch [aria-pressed="true"]').text()).toBe('nav.sidebar.personal')
    expect(view.findAll('[data-section]').map(group => group.attributes('data-section'))).toEqual(['api', 'guides', 'account'])
    expect(view.find('#sidebar-group-manage').exists()).toBe(false)
    await view.get('.scope-switch button').trigger('click')
    expect(view.get('#sidebar-users').text()).toContain('nav.groups')
    expect(view.get('#sidebar-resources').text()).toContain('nav.accounts')
    expect(view.find('#sidebar-api').exists()).toBe(false)
    expect(state.route.path).toBe('/keys')
    view.unmount()
  })

  it('opens a normally folded section for a nested admin destination', () => {
    state.auth.isAdmin = true
    state.route.path = '/admin/orders/plans'
    const view = sidebar()
    expect(view.get('[data-section="commerce"] .section-trigger').attributes('aria-expanded')).toBe('true')
    expect(view.get('#sidebar-commerce .sidebar-link-active').text()).toContain('nav.paymentPlans')
    view.unmount()
  })

  it('keeps tour anchors available across both scopes', () => {
    state.auth.isAdmin = true
    state.tour = true
    const view = sidebar()
    expect(view.find('#sidebar-group-manage').exists()).toBe(true)
    expect(view.find('#sidebar-channel-manage').exists()).toBe(true)
    expect(view.find('[data-tour="sidebar-my-keys"]').exists()).toBe(true)
    view.unmount()
  })
})

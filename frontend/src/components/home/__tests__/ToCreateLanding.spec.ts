import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import ToCreateLanding from '@/components/home/ToCreateLanding.vue'
import zhLanding from '@/i18n/locales/zh/landing'

const { appStore } = vi.hoisted(() => ({
  appStore: {
    cachedPublicSettings: {} as Record<string, unknown>,
  },
}))

vi.mock('@/stores/app', () => ({
  useAppStore: () => appStore,
}))

vi.mock('vue-i18n', async (importOriginal) => {
  const actual = await importOriginal<typeof import('vue-i18n')>()
  return {
    ...actual,
    useI18n: () => ({
      t: (key: string) => {
        const parts = key.split('.')
        let current: unknown = zhLanding
        for (const part of parts) {
          if (current && typeof current === 'object' && part in current) {
            current = (current as Record<string, unknown>)[part]
          } else {
            return key
          }
        }
        return typeof current === 'string' ? current : key
      },
    }),
  }
})

function mountLanding(isAuthenticated = false) {
  return mount(ToCreateLanding, {
    props: {
      siteName: '测试站',
      siteLogo: '',
      siteSubtitle: '',
      docUrl: '',
      isAuthenticated,
      dashboardPath: '/dashboard',
      userInitial: '',
      isDark: false,
      currentYear: 2026,
      showModelPlazaEntry: false,
    },
    global: {
      stubs: {
        RouterLink: {
          props: ['to'],
          template: '<a :href="typeof to === \'string\' ? to : \'\'"><slot /></a>',
        },
        LocaleSwitcher: { template: '<div />' },
        Icon: { template: '<span />' },
        EmailFirstAuthDialog: {
          props: ['open'],
          template: '<div data-testid="email-auth-stub" :data-open="String(open)" />',
        },
      },
    },
  })
}

describe('ToCreateLanding minimal Warm Ink layout', () => {
  beforeEach(() => {
    appStore.cachedPublicSettings = {
      api_base_url: 'https://api.lihe.chat',
    }
  })

  it('renders minimal single-screen hero with endpoint snippet and opens auth dialog', async () => {
    const wrapper = mountLanding(false)

    expect(wrapper.text()).toContain('测试站')
    expect(wrapper.text()).toContain('统一 AI 网关')
    expect(wrapper.text()).toContain('https://api.lihe.chat/v1')

    await wrapper.get('[data-testid="landing-primary-cta"]').trigger('click')
    expect(wrapper.get('[data-testid="email-auth-stub"]').attributes('data-open')).toBe('true')
  })

  it('routes authenticated users directly to their dashboard', () => {
    const wrapper = mountLanding(true)
    const links = wrapper.findAll('a')
    expect(links.some((link) => link.attributes('href') === '/dashboard')).toBe(true)
  })
})

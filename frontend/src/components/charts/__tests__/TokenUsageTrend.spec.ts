import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'

import TokenUsageTrend from '../TokenUsageTrend.vue'

const messages: Record<string, string> = {
  'admin.dashboard.tokenUsageTrend': 'Token Usage Trend',
  'admin.dashboard.noDataAvailable': 'No data available',
}

vi.mock('vue-i18n', async () => {
  const actual = await vi.importActual<typeof import('vue-i18n')>('vue-i18n')
  return {
    ...actual,
    useI18n: () => ({
      t: (key: string) => messages[key] ?? key,
    }),
  }
})


describe('TokenUsageTrend', () => {
  it('calculates cache hit rate against all prompt tokens', async () => {
    const wrapper = mount(TokenUsageTrend, {
      props: {
        trendData: [
          {
            date: '2026-05-08',
            requests: 1,
            input_tokens: 500,
            output_tokens: 100,
            cache_creation_tokens: 0,
            cache_read_tokens: 1500,
            cost: 0.01,
            actual_cost: 0.005,
          },
        ],
      },
      global: {
        stubs: {
          TrendExplorer: true,
        },
      },
    })

    await wrapper.findAll('button')[1].trigger('click')
    const series = wrapper.getComponent({ name: 'TrendExplorer' }).props('series')
    // Hit rate = 1500 / (500 + 1500 + 0) * 100 = 75%
    expect(series[0].values[0]).toBe(75)
  })

  it('returns 0 hit rate when all prompt tokens are zero', async () => {
    const wrapper = mount(TokenUsageTrend, {
      props: {
        trendData: [
          {
            date: '2026-05-08',
            requests: 0,
            input_tokens: 0,
            output_tokens: 0,
            cache_creation_tokens: 0,
            cache_read_tokens: 0,
            cost: 0,
            actual_cost: 0,
          },
        ],
      },
      global: {
        stubs: {
          TrendExplorer: true,
        },
      },
    })

    await wrapper.findAll('button')[1].trigger('click')
    const series = wrapper.getComponent({ name: 'TrendExplorer' }).props('series')
    expect(series[0].values[0]).toBe(0)
  })

  it('includes cache_creation_tokens in denominator for Anthropic models', async () => {
    const wrapper = mount(TokenUsageTrend, {
      props: {
        trendData: [
          {
            date: '2026-05-08',
            requests: 1,
            input_tokens: 200,
            output_tokens: 50,
            cache_creation_tokens: 300,
            cache_read_tokens: 500,
            cost: 0.02,
            actual_cost: 0.01,
          },
        ],
      },
      global: {
        stubs: {
          TrendExplorer: true,
        },
      },
    })

    await wrapper.findAll('button')[1].trigger('click')
    const series = wrapper.getComponent({ name: 'TrendExplorer' }).props('series')
    // Hit rate = 500 / (200 + 500 + 300) * 100 = 50%
    expect(series[0].values[0]).toBe(50)
  })
})

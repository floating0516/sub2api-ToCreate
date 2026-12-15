import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'

import DashboardTrendChart from '../DashboardTrendChart.vue'
import DashboardSparkline from '../DashboardSparkline.vue'

vi.mock('vue-i18n', async () => {
  const actual = await vi.importActual<typeof import('vue-i18n')>('vue-i18n')
  return {
    ...actual,
    useI18n: () => ({
      t: (key: string) => key
    })
  }
})

const { convertFromPixel, dispatchAction } = vi.hoisted(() => ({
  convertFromPixel: vi.fn(),
  dispatchAction: vi.fn()
}))

vi.mock('echarts/core', () => ({ use: vi.fn(), format: { getTooltipMarker: () => '' } }))
vi.mock('echarts/charts', () => ({ LineChart: {}, BarChart: {} }))
vi.mock('echarts/components', () => ({
  AriaComponent: {},
  GridComponent: {},
  TooltipComponent: {}
}))
vi.mock('echarts/features', () => ({ UniversalTransition: {} }))
vi.mock('echarts/renderers', () => ({ CanvasRenderer: {} }))
vi.mock('vue-echarts', async () => {
  const { defineComponent } = await vi.importActual<typeof import('vue')>('vue')
  return {
    default: defineComponent({
      name: 'VChart',
      setup: () => ({ convertFromPixel, dispatchAction }),
      props: {
        option: { type: Object, required: true },
        updateOptions: { type: Object, required: true },
        autoresize: { type: [Boolean, Object], default: false }
      },
      template: '<div class="v-chart-stub" />'
    })
  }
})

describe('DashboardTrendChart', () => {
  it('labels token quantities on the axis and in tooltips without relabeling prices or rates', async () => {
    const wrapper = mount(DashboardTrendChart, {
      props: {
        labels: ['00:00'],
        series: [{ label: 'a', color: '#279e81', values: [1250] }],
        unit: 'tokens'
      }
    })
    const chart = () => wrapper.getComponent({ name: 'VChart' }).props('option')
    const tick = (n: number) => chart().yAxis.axisLabel.formatter(n)
    expect([0, 850, 1250, 999999, 3400000, 2800000000, 1e12].map(tick)).toEqual([
      '0 Token', '850 Token', '1.25K Token', '1M Token', '3.4M Token', '2.8B Token', '1T Token'
    ])
    expect(chart().tooltip.formatter([{ value: 1250 }])).toContain('1.25K Token')
    await wrapper.setProps({ unit: 'usd' })
    expect(tick(12)).toBe('$12.00')
    await wrapper.setProps({ unit: 'percent' })
    expect(tick(12)).toBe('12%')
  })

  it('rounds trend lines without averaging peaks or bridging gaps', () => {
    const wrapper = mount(DashboardTrendChart, {
      props: {
        labels: ['00:00', '01:00', '02:00', '03:00'],
        series: [{ label: 'a', color: '#279e81', values: [0, 90, 0, 0] }]
      }
    })
    const [line] = wrapper.getComponent({ name: 'VChart' }).props('option').series
    expect(line).toMatchObject({ data: [0, 90, 0, 0], smoothMonotone: 'x', connectNulls: false })
    expect(line.smooth).toBeGreaterThan(0)
    expect(line.smooth).toBeLessThan(0.5)
  })

  it('stacks tokens but compares billed and standard prices side by side', async () => {
    const wrapper = mount(DashboardTrendChart, {
      props: {
        labels: ['00:00', '01:00'],
        series: [
          { label: 'a', color: '#279e81', values: [10, 20] },
          { label: 'b', color: '#d47c55', values: [5, 12] }
        ],
        variant: 'columns',
        unit: 'tokens'
      }
    })
    const chart = () => wrapper.getComponent({ name: 'VChart' }).props('option')
    expect(chart().series[1]).toMatchObject({ type: 'bar', stack: 'usage', data: [5, 12] })
    await wrapper.setProps({ unit: 'usd' })
    expect(chart().series[0].stack).toBeUndefined()
    await wrapper.setProps({ unit: 'tokens', variant: 'area' })
    expect(chart().series[1]).toMatchObject({ type: 'line', stack: 'usage', smooth: false })
    expect(chart().series[1].areaStyle).toBeDefined()
    await wrapper.setProps({ variant: 'trend' })
    expect(chart().series[1].stack).toBeUndefined()
  })

  it('replaces obsolete series and x-axis data when the trend query changes', () => {
    const wrapper = mount(DashboardTrendChart, {
      props: {
        labels: ['00:00', '01:00'],
        series: [{ label: 'gpt-5.6-sol', color: '#22a06b', values: [10, 20] }],
        loading: false
      },
      global: {
        stubs: {
          LoadingSpinner: true
        }
      }
    })

    expect(wrapper.getComponent({ name: 'VChart' }).props('updateOptions')).toEqual({
      notMerge: false,
      lazyUpdate: false,
      replaceMerge: ['series', 'xAxis', 'yAxis']
    })
    expect(wrapper.getComponent({ name: 'VChart' }).props('option').tooltip.extraCssText).toContain(
      'overflow-wrap: anywhere'
    )
  })

  it('sorts tooltip rows by the hovered bucket usage', () => {
    const wrapper = mount(DashboardTrendChart, {
      props: {
        labels: ['00:00'],
        series: [
          { label: 'gpt-5.6-sol', color: '#22a06b', values: [10] },
          { label: 'claude-sonnet', color: '#e06c45', values: [90] },
          { label: 'gemini-2.5-pro', color: '#3978d4', values: [40] }
        ],
        loading: false
      },
      global: {
        stubs: {
          LoadingSpinner: true
        }
      }
    })

    const { tooltip } = wrapper.getComponent({ name: 'VChart' }).props('option')
    expect(tooltip.trigger).toBe('axis')
    expect(tooltip).not.toHaveProperty('triggerOn')
    const formatter = tooltip.formatter
    const output = formatter([
      { axisValueLabel: '00:00', seriesName: 'gpt-5.6-sol', value: 10, marker: '' },
      { axisValueLabel: '00:00', seriesName: 'claude-sonnet', value: 90, marker: '' },
      { axisValueLabel: '00:00', seriesName: 'gemini-2.5-pro', value: 40, marker: '' }
    ])

    expect(output).toContain('90 Token')
    expect(output.indexOf('claude-sonnet')).toBeLessThan(output.indexOf('gemini-2.5-pro'))
    expect(output.indexOf('gemini-2.5-pro')).toBeLessThan(output.indexOf('gpt-5.6-sol'))
  })

  it('shows only the hovered share band, including when crossing bands on the same date', async () => {
    const series = [
      { label: 'model-a', color: '#22a06b', values: [0, 15] },
      { label: 'model-<b>', color: '#e06c45', values: [0, 5] }
    ]
    const wrapper = mount(DashboardTrendChart, {
      props: { labels: ['00:00', '01:00'], series, share: true }
    })
    const chart = wrapper.getComponent({ name: 'VChart' })
    const option = chart.props('option')
    expect(option.tooltip.triggerOn).toBe('none')
    expect(option.series[0].triggerEvent).toBe(true)
    expect(option.series[0].smooth).toBe(false)
    expect(option.series[0].data).toEqual([null, 75])

    const hover = (seriesName: string, offsetY: number) => {
      chart.vm.$emit('mousemove', { seriesName, event: { offsetX: 120, offsetY } })
      return dispatchAction.mock.lastCall?.[0]
    }
    convertFromPixel.mockReturnValue(1)
    expect(hover('model-a', 90).tooltip.formatter()).toContain('01:00<br/>model-a <strong>75.0%</strong> · 15 Token')
    expect(convertFromPixel).toHaveBeenCalledWith({ xAxisIndex: 0 }, 120)
    expect(hover('model-<b>', 10).tooltip.formatter()).toContain('01:00<br/>model-&lt;b&gt; <strong>25.0%</strong>')
    chart.vm.$emit('mouseout')
    expect(dispatchAction).toHaveBeenLastCalledWith({ type: 'hideTip' })

    await wrapper.setProps({ series: [series[1]] })
    expect(hover('model-<b>', 10).tooltip.formatter()).toContain('100.0%')
    convertFromPixel.mockReturnValue(0)
    expect(hover('model-<b>', 10)).toEqual({ type: 'hideTip' })
  })
})

describe('DashboardSparkline', () => {
  it('keeps peaks at the measured positions and flat samples level', async () => {
    const wrapper = mount(DashboardSparkline, { props: { values: [0, 90, 0] } })
    const path = () => wrapper.get('path').attributes('d')
    expect(path()).toMatch(/^M2,24\.0 C[^C]+ 42\.00,4\.0 C[^C]+ 82\.00,24\.0$/)
    for (const values of [[], [5], [5, 5, 5]]) {
      await wrapper.setProps({ values })
      expect(path()).toBe('M2,14 H82')
    }
  })
})

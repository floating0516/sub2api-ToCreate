<template>
  <div class="card p-4">
    <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
      <h3 class="text-sm font-semibold">{{ t('payment.admin.dailyRevenue') }}</h3>
      <select v-if="currencies.length > 1" v-model="currency" :aria-label="t('dashboard.charts.currency')"
        class="rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs text-[var(--fg)]">
        <option v-for="code in currencies" :key="code" :value="code">{{ code }}</option>
      </select>
    </div>
    <div class="h-64">
      <div v-if="loading" class="flex h-full items-center justify-center">
        <LoadingSpinner size="md" />
      </div>
      <Line
        v-else-if="chartData"
        :key="isDarkMode ? 'dark' : 'light'"
        :data="chartData"
        :options="chartOptions"
      />
      <div
        v-else
        class="flex h-full items-center justify-center text-sm text-gray-500 dark:text-gray-400"
      >
        {{ t('payment.admin.noData') }}
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useHtmlDarkMode } from '@/composables/useHtmlDarkMode'
import { activityAxisColor, activityGridColor } from '@/components/user/dashboard/dashboardActivityTheme'
import { useI18n } from 'vue-i18n'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  Filler
} from 'chart.js'
import { Line } from 'vue-chartjs'
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'
import type { DailyPaymentStats } from '@/types/payment'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend, Filler)

const { t } = useI18n()

const props = defineProps<{
  data: DailyPaymentStats[]
  loading?: boolean
}>()

const currencies = computed(() => [...new Set(props.data.flatMap(day => Object.keys(day.amount)))].sort())
const currency = ref('')
watch(currencies, codes => {
  if (!codes.includes(currency.value)) currency.value = codes[0] ?? ''
}, { immediate: true })

const chartData = computed(() => {
  if (!props.data || props.data.length === 0) return null
  return {
    labels: props.data.map(d => d.date),
    datasets: [
      {
        label: currency.value + ' ' + t('payment.admin.revenue'),
        data: props.data.map(day => day.amount[currency.value] || 0),
        borderColor: '#d47c55',
        backgroundColor: 'rgba(212, 124, 85, .09)',
        fill: true, tension: 0, pointRadius: 1, pointHoverRadius: 4
      },
      {
        label: t('payment.admin.orderCount') + ' (' + t('common.total') + ')',
        data: props.data.map(d => d.count),
        borderColor: 'rgb(16, 185, 129)',
        backgroundColor: 'rgba(16, 185, 129, 0.1)',
        fill: false,
        tension: 0.3,
        pointRadius: 3,
        pointHoverRadius: 5,
        yAxisID: 'y1',
      }
    ]
  }
})

const isDarkMode = useHtmlDarkMode()
const axisColor = computed(() => activityAxisColor(isDarkMode.value))
const gridColor = computed(() => activityGridColor(isDarkMode.value))

const chartOptions = computed(() => ({
  responsive: true,
  maintainAspectRatio: false,
  color: axisColor.value,
  interaction: { mode: 'index' as const, intersect: false },
  scales: {
    x: {
      grid: { color: gridColor.value },
      ticks: { color: axisColor.value, font: { size: 10 } },
    },
    y: {
      type: 'linear' as const,
      display: true,
      position: 'left' as const,
      title: { display: true, text: t('payment.admin.revenue') + ' ' + currency.value, color: axisColor.value },
      grid: { color: gridColor.value },
      ticks: { color: axisColor.value, font: { size: 10 } },
    },
    y1: {
      type: 'linear' as const,
      display: true,
      position: 'right' as const,
      title: { display: true, text: t('payment.admin.orderCount'), color: axisColor.value },
      grid: { drawOnChartArea: false },
      ticks: { color: axisColor.value, font: { size: 10 } },
    }
  },
  plugins: {
    legend: {
      position: 'top' as const,
      labels: { color: axisColor.value },
    },
  }
}))
</script>

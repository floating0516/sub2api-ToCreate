<template>
  <svg class="dashboard-sparkline" viewBox="0 0 84 28" aria-hidden="true">
    <path :d="path" :stroke="color" />
  </svg>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { trendSmoothness } from './dashboardActivityTheme'

const props = withDefaults(defineProps<{
  values?: number[]
  color?: string
}>(), {
  values: () => [],
  color: '#aa7149'
})

const path = computed(() => {
  const { values } = props
  const min = Math.min(...values)
  const range = Math.max(...values) - min
  if (values.length < 2 || !range) return 'M2,14 H82'

  const step = 80 / (values.length - 1)
  const handle = step * trendSmoothness
  const y = values.map(value => (24 - ((value - min) / range) * 20).toFixed(1))
  if (values.length === 2) return `M2,${y[0]} L82,${y[1]}`

  // Horizontal handles keep each segment within its two measured values.
  let d = `M2,${y[0]}`
  for (let i = 1; i < y.length; i++) {
    const x = 2 + i * step
    d += ` C${(x - step + handle).toFixed(2)},${y[i - 1]} ${(x - handle).toFixed(2)},${y[i]} ${x.toFixed(2)},${y[i]}`
  }
  return d
})
</script>

<style scoped>
.dashboard-sparkline {
  display: block;
  width: 84px;
  height: 28px;
}

.dashboard-sparkline path {
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-width: 1.8;
}
</style>

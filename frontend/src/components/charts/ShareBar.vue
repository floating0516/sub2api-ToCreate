<template>
  <span class="usage-share" :title="tokens ? formatTokenCount(value) + ' / ' + formatTokenCount(total) : value.toLocaleString() + ' / ' + total.toLocaleString()">
    <span><i :style="{ width: percent + '%' }" /></span>
    {{ total ? (percent > 0 && percent < 0.1 ? '<0.1' : percent.toFixed(1)) + '%' : '-' }}
  </span>
</template>

<script setup lang="ts">
import { formatTokenCount } from '@/utils/tokenCount'
import { computed } from 'vue'
const props = defineProps<{ value: number; total: number; tokens?: boolean }>()
const percent = computed(() => props.total > 0 ? Math.min(100, Math.max(0, props.value / props.total * 100)) : 0)
</script>

<style scoped>
.usage-share { display:flex; width:100%; min-width:96px; align-items:center; gap:8px; margin-top:3px; color:var(--subtle); font:11px/15px ui-monospace,monospace; }
.usage-share span { flex:1; background:var(--border); border-radius:3px; height:4px; }
.usage-share i { display:block; height:100%; background:var(--accent); border-radius:inherit; }
</style>

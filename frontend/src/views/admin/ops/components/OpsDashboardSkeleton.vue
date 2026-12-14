<script setup lang="ts">
defineProps<{ fullscreen?: boolean }>()
</script>

<template>
  <div class="animate-pulse space-y-5" aria-busy="true">
    <div class="h-8 w-40 rounded bg-[var(--card)]"></div>
    <div v-if="!fullscreen" class="h-8 w-full rounded bg-[var(--card)]"></div>
    <div class="grid grid-cols-2 gap-4 border-y border-[var(--border)] py-4 sm:grid-cols-3 xl:grid-cols-6">
      <div v-for="i in 6" :key="i" class="h-16 rounded bg-[var(--card)]"></div>
    </div>
    <div class="grid gap-5 lg:grid-cols-3">
      <div class="h-72 rounded bg-[var(--card)] lg:col-span-2"></div>
      <div class="h-72 rounded bg-[var(--card)]"></div>
    </div>
  </div>
</template>

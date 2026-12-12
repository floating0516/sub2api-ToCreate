<template>
  <div
    class="flex items-center justify-between gap-2.5 rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-2 font-mono text-xs tabular-nums text-[var(--fg)]"
  >
    <code class="min-w-0 truncate">{{ code }}</code>
    <button
      type="button"
      class="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded text-[var(--subtle)] hover:bg-[var(--surface)] hover:text-[var(--fg)]"
      :title="copied ? copiedLabel : copyLabel"
      :aria-label="copied ? copiedLabel : copyLabel"
      @click="copyToClipboard(code, copiedLabel)"
    >
      <Icon :name="copied ? 'check' : 'clipboard'" size="sm" />
    </button>
  </div>
</template>

<script setup lang="ts">
import Icon from '@/components/icons/Icon.vue'
import { useClipboard } from '@/composables/useClipboard'

defineProps<{
  code: string
  copyLabel: string
  copiedLabel: string
}>()

const { copied, copyToClipboard } = useClipboard()
</script>

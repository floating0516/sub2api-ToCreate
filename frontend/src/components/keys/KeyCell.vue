<template>
  <button
    type="button"
    class="inline-flex items-center gap-1.5 rounded-md border border-gray-200 bg-gray-100 px-2 py-1 font-mono text-xs tabular-nums text-gray-700 transition-colors duration-150 hover:border-gray-300 hover:text-gray-900 dark:border-dark-700 dark:bg-dark-800 dark:text-dark-200 dark:hover:border-dark-600 dark:hover:text-dark-50"
    :title="copied ? copiedTitle : copyTitle"
    @click="$emit('copy')"
  >
    <span class="select-all">{{ maskedKey }}</span>
    <Icon
      v-if="copied"
      name="check"
      size="xs"
      class="text-[var(--ok)]"
      :stroke-width="2"
    />
    <Icon
      v-else
      name="clipboard"
      size="xs"
      class="text-gray-400 dark:text-dark-400"
    />
  </button>
</template>

<script setup lang="ts">
import Icon from '@/components/icons/Icon.vue'

defineProps<{
  maskedKey: string
  copied: boolean
  copyTitle: string
  copiedTitle: string
}>()

defineEmits<{
  (event: 'copy'): void
}>()
</script>

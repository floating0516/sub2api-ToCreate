<template>
  <span class="inline-flex items-center gap-1.5 text-xs">
    <span
      class="inline-block h-1.5 w-1.5 shrink-0 rounded-full"
      :class="dotClass"
      aria-hidden="true"
    />
    <span v-if="label || $slots.default" :class="labelClass">
      <slot>{{ label }}</slot>
    </span>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    status?: 'ok' | 'danger' | 'accent' | 'muted'
    label?: string
  }>(),
  {
    status: 'ok',
    label: '',
  },
)

const dotClass = computed(() => {
  switch (props.status) {
    case 'ok':
      return 'bg-[var(--ok)]'
    case 'danger':
      return 'bg-[var(--danger)]'
    case 'accent':
      return 'bg-[var(--accent)]'
    default:
      return 'bg-[var(--muted)]'
  }
})

const labelClass = computed(() =>
  props.status === 'muted' ? 'text-[var(--muted)]' : 'text-[var(--fg)]',
)
</script>

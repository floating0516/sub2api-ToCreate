<template>
  <button
    ref="trigger"
    type="button"
    class="btn btn-ghost btn-icon"
    aria-haspopup="menu"
    :aria-expanded="open"
    :aria-label="label"
    :title="label"
    @click.stop="toggle"
    @keydown.down.prevent="show()"
    @keydown.up.prevent="show(-1)"
  >
    <Icon name="more" size="md" />
  </button>
  <Teleport to="body">
    <div
      v-if="open"
      ref="panel"
      class="dropdown fixed w-max min-w-40 max-w-[calc(100vw-1rem)] overflow-y-auto"
      role="menu"
      :aria-label="label"
      @click="close(true)"
      @keydown.esc.prevent.stop="close(true)"
      @keydown.tab="close(true)"
      @keydown.down.prevent="move(1)"
      @keydown.up.prevent="move(-1)"
      @keydown.home.prevent="focus(0)"
      @keydown.end.prevent="focus(-1)"
    >
      <slot />
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import Icon from '@/components/icons/Icon.vue'

defineProps<{ label: string }>()
const open = ref(false)
const trigger = ref<HTMLButtonElement>()
const panel = ref<HTMLElement>()

function items() {
  return Array.from(panel.value?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])
}

function focus(index: number) {
  const options = items()
  options[index < 0 ? options.length - 1 : index]?.focus()
}

function move(delta: number) {
  const options = items()
  const current = options.findIndex(item => item === document.activeElement)
  options[(current + delta + options.length) % options.length]?.focus()
}

function close(restoreFocus = false) {
  open.value = false
  if (restoreFocus) trigger.value?.focus({ preventScroll: true })
}

function toggle() {
  if (open.value) close()
  else void show()
}

async function show(index = 0) {
  open.value = true
  await nextTick()
  if (!panel.value || !trigger.value) return
  const anchor = trigger.value.getBoundingClientRect()
  const menu = panel.value
  const below = window.innerHeight - anchor.bottom - 12
  const above = anchor.top - 12
  const flip = menu.offsetHeight > below && above > below
  menu.style.maxHeight = Math.max(0, flip ? above : below) + 'px'
  menu.style.top = (flip ? anchor.top - menu.offsetHeight - 4 : anchor.bottom + 4) + 'px'
  menu.style.left = Math.max(8, Math.min(anchor.right, window.innerWidth - 8) - menu.offsetWidth) + 'px'
  focus(index)
}

// Listen only while open: virtualized tables can contain many triggers.
watch(open, (active, _, onCleanup) => {
  if (!active) return
  const dismiss = (event: Event) => {
    const target = event.target
    if (target instanceof Node && (panel.value?.contains(target) || trigger.value?.contains(target))) return
    close()
  }
  window.addEventListener('pointerdown', dismiss, true)
  window.addEventListener('focusin', dismiss, true)
  window.addEventListener('scroll', dismiss, true)
  window.addEventListener('resize', dismiss)
  onCleanup(() => {
    window.removeEventListener('pointerdown', dismiss, true)
    window.removeEventListener('focusin', dismiss, true)
    window.removeEventListener('scroll', dismiss, true)
    window.removeEventListener('resize', dismiss)
  })
})
</script>

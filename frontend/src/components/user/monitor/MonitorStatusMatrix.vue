<template>
  <section class="matrix-section">
    <div class="matrix-header-bar">
      <div class="min-w-0">
        <h2 class="matrix-title">{{ t('channelStatus.matrix.title') }}</h2>
        <p class="matrix-desc">{{ t('channelStatus.matrix.description') }}</p>
      </div>
      <span class="matrix-bucket-badge">{{ t('channelStatus.matrix.bucket') }}</span>
    </div>

    <div class="min-h-0 flex-1">
      <div
        v-if="rows.length"
        class="matrix-scroll max-h-[min(42vh,420px)] max-w-full overflow-auto"
      >
        <div class="matrix-table w-full">
          <div class="matrix-header matrix-row sticky top-0 z-[3]">
            <span>{{ t('channelStatus.matrix.dimension') }}</span>
            <span>{{ t('monitorCommon.availabilityPrefix') }}</span>
            <span>{{ t('channelStatus.matrix.latency') }}</span>
            <span>{{ t('channelStatus.matrix.ping') }}</span>
            <span class="pulse-axis flex justify-between gap-3">
              <i class="not-italic">{{ t('monitorCommon.past') }}</i>
              <i class="not-italic">{{ t('monitorCommon.now') }}</i>
            </span>
          </div>
          <button
            v-for="row in rows"
            :key="row.id"
            type="button"
            class="matrix-row matrix-data-row w-full text-left"
            @click="emit('rowClick', row.id)"
          >
            <div class="dimension-cell flex min-w-0 items-center gap-2" :title="row.label">
              <span :class="['status-dot', cellClass(row.status)]"></span>
              <strong class="truncate text-[13px] font-medium text-[var(--fg)]">{{ row.label }}</strong>
            </div>
            <strong class="summary-value font-mono text-xs font-normal tabular-nums text-[var(--subtle)]">
              {{ formatAvailability(row.availability) }}
            </strong>
            <strong class="summary-value font-mono text-xs font-normal tabular-nums text-[var(--subtle)]">
              {{ row.latency }}
            </strong>
            <strong class="summary-value font-mono text-xs font-normal tabular-nums text-[var(--subtle)]">
              {{ row.ping }}
            </strong>
            <div class="pulse-track grid items-stretch" :style="trackStyle(row.cells.length)">
              <span
                v-for="(cell, index) in row.cells"
                :key="`${row.id}:${index}`"
                class="pulse-cell relative rounded-[2px] border-0 p-0 outline-offset-1"
                :class="[cellClass(cell.status), cell.status === 'empty' ? 'is-empty' : 'has-data']"
                :aria-label="cell.title"
                @mouseenter="showTooltip($event, cell)"
                @mousemove="moveTooltip($event)"
                @mouseleave="hideTooltip"
              />
            </div>
          </button>
        </div>
      </div>
      <div v-else class="flex min-h-[160px] items-center justify-center py-6">
        <EmptyState
          :title="t('channelStatus.matrix.emptyTitle')"
          :description="t('channelStatus.empty.filterDescription')"
        />
      </div>

      <div class="matrix-legend" :aria-label="t('channelStatus.matrix.legendAria')">
        <div class="flex flex-wrap items-center gap-4 text-[11px] text-[var(--muted)]">
          <span class="inline-flex items-center gap-1.5"><i class="status-dot health-score10"></i>{{ t('channelStatus.matrix.healthyLegend') }}</span>
          <span class="inline-flex items-center gap-1.5"><i class="status-dot health-score6"></i>{{ t('channelStatus.matrix.warningLegend') }}</span>
          <span class="inline-flex items-center gap-1.5"><i class="status-dot health-score2"></i>{{ t('channelStatus.matrix.criticalLegend') }}</span>
          <span class="inline-flex items-center gap-1.5"><i class="status-dot health-unknown"></i>{{ t('channelStatus.matrix.unknownLegend') }}</span>
        </div>
      </div>
    </div>

    <Teleport to="body">
      <div
        v-if="floatingTooltip.visible"
        class="matrix-floating-tooltip"
        :style="{ left: `${floatingTooltip.x}px`, top: `${floatingTooltip.y}px` }"
        role="tooltip"
      >
        <span
          v-for="(line, index) in floatingTooltip.lines"
          :key="`${index}:${line}`"
          class="matrix-floating-tooltip-line"
          :class="index === 0 ? 'matrix-floating-tooltip-title' : ''"
        >
          {{ line }}
        </span>
      </div>
    </Teleport>
  </section>
</template>

<script setup lang="ts">
import { reactive } from 'vue'
import { useI18n } from 'vue-i18n'
import EmptyState from '@/components/common/EmptyState.vue'

export interface MatrixCell {
  status: string
  title: string
  lines?: string[]
}

export interface MatrixRow {
  id: number
  label: string
  status: string
  availability: number | null
  latency: string
  ping: string
  cells: MatrixCell[]
}

defineProps<{
  rows: MatrixRow[]
}>()

const emit = defineEmits<{
  (e: 'rowClick', id: number): void
}>()

const { t } = useI18n()

const floatingTooltip = reactive({
  visible: false,
  x: 0,
  y: 0,
  lines: [] as string[],
})

function cellClass(status: string) {
  if (status === 'operational') return 'health-score10'
  if (status === 'degraded') return 'health-score6'
  if (status === 'failed' || status === 'error') return 'health-score1'
  return 'health-unknown'
}

function formatAvailability(value: number | null) {
  if (value == null || Number.isNaN(value)) return '—'
  return `${value.toFixed(2)}%`
}

function trackStyle(count: number) {
  return {
    gridTemplateColumns: `repeat(${Math.max(1, count)}, minmax(0, 1fr))`,
  }
}

function showTooltip(event: MouseEvent, cell: MatrixCell) {
  const lines = cell.lines?.length ? cell.lines : cell.title.split(' · ').filter(Boolean)
  if (!lines.length) return
  floatingTooltip.lines = lines
  floatingTooltip.visible = true
  moveTooltip(event)
}

function moveTooltip(event: MouseEvent) {
  const halfWidth = Math.min(144, window.innerWidth / 2 - 12)
  floatingTooltip.x = Math.max(halfWidth + 12, Math.min(event.clientX, window.innerWidth - halfWidth - 12))
  floatingTooltip.y = Math.max(24 + floatingTooltip.lines.length * 18, event.clientY - 10)
}

function hideTooltip() {
  floatingTooltip.visible = false
}
</script>

<style scoped>
.matrix-section {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.matrix-header-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.matrix-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--fg);
}

.matrix-desc {
  margin-top: 2px;
  font-size: 12px;
  color: var(--subtle);
}

.matrix-bucket-badge {
  flex: none;
  border-radius: 5px;
  border: 1px solid var(--border);
  background: var(--card);
  padding: 2px 8px;
  font: 11px ui-monospace, monospace;
  color: var(--subtle);
}

.matrix-row {
  display: grid;
  grid-template-columns:
    minmax(120px, 1.2fr)
    minmax(52px, 0.34fr)
    minmax(58px, 0.36fr)
    minmax(52px, 0.34fr)
    minmax(120px, 2.8fr);
  align-items: center;
  gap: 0.5rem clamp(0.25rem, 0.8vw, 0.625rem);
  min-height: 36px;
}

.matrix-header {
  background: var(--surface);
  border-bottom: 1px solid var(--border);
  font-size: 11px;
  font-weight: 400;
  color: var(--muted);
  min-height: 30px;
}

.matrix-data-row {
  border-bottom: 1px solid var(--border);
  padding-block: 4px;
  transition: background-color 0.12s ease;
}

.matrix-data-row:hover {
  background: var(--card);
}

.matrix-data-row:last-child {
  border-bottom: 0;
}

.matrix-table,
.pulse-track {
  min-width: 0;
}
.pulse-track {
  height: 14px;
  gap: 2px;
}
.status-dot {
  display: inline-block;
  height: 7px;
  width: 7px;
  flex: none;
  border-radius: 9999px;
}
.health-score10 { background: var(--ok); }
.health-score6  { background: #d99225; }
.health-score2, .health-score1 { background: var(--danger); }
.health-unknown  { background: var(--selected, #d1d5db); }

.matrix-legend {
  margin-top: 14px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 18px;
}

.pulse-cell {
  position: relative;
  min-width: 0;
  min-height: 14px;
}
.pulse-cell.has-data {
  cursor: help;
}
.pulse-cell.is-empty {
  opacity: 0.7;
  cursor: default;
}
.pulse-cell.has-data:hover,
.pulse-cell.has-data:focus-visible {
  outline: 1.5px solid var(--fg);
  outline-offset: 1px;
  z-index: 5;
}
.matrix-floating-tooltip {
  pointer-events: none;
  position: fixed;
  z-index: 9999;
  min-width: 11.5rem;
  max-width: min(18rem, calc(100vw - 1.5rem));
  transform: translate(-50%, -100%);
  border-radius: 8px;
  border: 1px solid var(--border, rgb(229 231 235));
  background: var(--surface, rgb(255 255 255));
  padding: 7px 10px;
  box-shadow: 0 12px 28px -10px rgb(0 0 0 / 0.28);
  overflow-wrap: anywhere;
}
.matrix-floating-tooltip-line {
  display: block;
  font: 11px/1.45 ui-monospace, monospace;
  color: var(--subtle);
}
.matrix-floating-tooltip-title {
  margin-bottom: 3px;
  font-family: inherit;
  font-weight: 600;
  color: var(--fg);
}
@media (max-width: 640px) {
  .matrix-row {
    grid-template-columns: minmax(0, 1fr) 65px 64px 52px;
    gap: 0.35rem;
  }
  .matrix-data-row {
    padding-block: 9px;
  }
  .matrix-row > :last-child {
    grid-column: 1 / -1;
  }
  .matrix-header span {
    overflow-wrap: anywhere;
  }
}
</style>

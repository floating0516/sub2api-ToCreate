<template>
  <div class="channels-list">
    <div v-if="loading" data-testid="channels-loading" class="channels-state">
      <Icon name="refresh" size="lg" class="inline-block animate-spin text-[var(--muted)]" />
    </div>

    <div v-else-if="rows.length === 0" data-testid="channels-empty" class="channels-state">
      <Icon name="inbox" size="xl" class="mx-auto mb-2 h-10 w-10 text-[var(--muted)]" />
      <p class="text-[13px] text-[var(--subtle)]">{{ emptyLabel }}</p>
    </div>

    <article
      v-else
      v-for="(channel, chIdx) in rows"
      :key="`${channel.name}-${chIdx}`"
      data-testid="channel-card"
      class="channel-card"
    >
      <header class="channel-card-header">
        <div class="min-w-0">
          <h2 class="channel-name">{{ channel.name }}</h2>
          <p v-if="channel.description" class="channel-desc">
            {{ channel.description }}
          </p>
        </div>
        <p class="channel-summary">
          {{ t('availableChannels.summary', {
            groups: groupCount(channel),
            models: modelCount(channel),
          }) }}
        </p>
      </header>

      <div
        v-for="section in channel.platforms"
        :key="`${channel.name}-${section.platform}`"
        class="channel-platform-section"
      >
        <div class="channel-platform-bar">
          <span
            :class="[
              'channel-platform-badge',
              platformBadgeClass(section.platform),
            ]"
          >
            <PlatformIcon :platform="section.platform as GroupPlatform" size="xs" />
            {{ section.platform }}
          </span>
          <span class="channel-platform-meta">
            {{ columns.groups }} · {{ section.groups.length }}
          </span>
        </div>

        <section class="channel-subsection">
          <h3 class="sr-only">{{ columns.groups }}</h3>
          <div class="channel-groups-wrap">
            <div
              v-if="exclusiveGroups(section).length > 0"
              class="channel-group-row"
            >
              <span
                class="channel-group-kind channel-group-kind-exclusive"
                :title="t('availableChannels.exclusiveTooltip')"
              >
                <Icon name="shield" size="xs" class="h-3 w-3" />
                {{ t('availableChannels.exclusive') }}
              </span>
              <div
                v-for="g in visibleGroups(exclusiveGroups(section), sectionKey(channel.name, section.platform, 'ex'))"
                :key="`ex-${g.id}`"
                class="inline-flex max-w-full min-w-0 flex-wrap items-center gap-1"
              >
                <GroupBadge
                  class="max-w-full"
                  :name="g.name"
                  :platform="g.platform as GroupPlatform"
                  :subscription-type="(g.subscription_type || 'standard') as SubscriptionType"
                  :rate-multiplier="g.rate_multiplier"
                  :user-rate-multiplier="userGroupRates[g.id] ?? null"
                  always-show-rate
                />
                <span
                  v-if="hasPeakRate(g)"
                  class="channel-peak-pill"
                  :title="peakRateTitle(g)"
                >
                  <Icon name="clock" size="xs" class="h-3 w-3" />
                  {{ peakRateLabel(g) }}
                </span>
              </div>
              <button
                v-if="canToggleGroups(exclusiveGroups(section))"
                type="button"
                class="channel-toggle-btn"
                @click="toggleGroups(sectionKey(channel.name, section.platform, 'ex'))"
              >
                {{ groupToggleLabel(exclusiveGroups(section), sectionKey(channel.name, section.platform, 'ex')) }}
              </button>
            </div>

            <div
              v-if="publicGroups(section).length > 0"
              class="channel-group-row"
            >
              <span
                class="channel-group-kind channel-group-kind-public"
                :title="t('availableChannels.publicTooltip')"
              >
                <Icon name="globe" size="xs" class="h-3 w-3" />
                {{ t('availableChannels.public') }}
              </span>
              <div
                v-for="g in visibleGroups(publicGroups(section), sectionKey(channel.name, section.platform, 'pub'))"
                :key="`pub-${g.id}`"
                class="inline-flex max-w-full min-w-0 flex-wrap items-center gap-1"
              >
                <GroupBadge
                  class="max-w-full"
                  :name="g.name"
                  :platform="g.platform as GroupPlatform"
                  :subscription-type="(g.subscription_type || 'standard') as SubscriptionType"
                  :rate-multiplier="g.rate_multiplier"
                  :user-rate-multiplier="userGroupRates[g.id] ?? null"
                  always-show-rate
                />
                <span
                  v-if="hasPeakRate(g)"
                  class="channel-peak-pill"
                  :title="peakRateTitle(g)"
                >
                  <Icon name="clock" size="xs" class="h-3 w-3" />
                  {{ peakRateLabel(g) }}
                </span>
              </div>
              <button
                v-if="canToggleGroups(publicGroups(section))"
                type="button"
                class="channel-toggle-btn"
                @click="toggleGroups(sectionKey(channel.name, section.platform, 'pub'))"
              >
                {{ groupToggleLabel(publicGroups(section), sectionKey(channel.name, section.platform, 'pub')) }}
              </button>
            </div>

            <span v-if="section.groups.length === 0" class="text-xs text-[var(--muted)]">-</span>
          </div>
        </section>

        <section class="channel-subsection">
          <div class="channel-models-heading">
            <h3 class="channel-subsection-title">{{ columns.supportedModels }}</h3>
            <p v-if="section.supported_models.some(isTokenModel)" class="channel-models-hint">
              {{ t('availableChannels.modelHint') }}
            </p>
          </div>
          <div
            v-if="section.supported_models.length > 0"
            class="channel-models-grid"
          >
            <div
              v-for="m in section.supported_models"
              :key="`${section.platform}-${m.name}`"
              class="model-tile"
            >
              <SupportedModelChip
                class="model-tile-chip"
                :model="m"
                :pricing-key-prefix="pricingKeyPrefix"
                :no-pricing-label="noPricingLabel"
                :show-platform="false"
                :platform-hint="section.platform"
                unstyled
                @copy-model="copyModel(m.name)"
              />
              <span v-if="m.pricing?.intervals?.length" class="model-tier">
                {{ t(pricingKeyPrefix + '.intervals') }}
              </span>
              <span class="model-tile-price">
                {{ inlinePrice(m) }}
              </span>
            </div>
          </div>
          <span v-else class="text-xs text-[var(--muted)]">{{ noModelsLabel }}</span>
        </section>
      </div>
    </article>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '@/components/icons/Icon.vue'
import PlatformIcon from '@/components/common/PlatformIcon.vue'
import GroupBadge from '@/components/common/GroupBadge.vue'
import SupportedModelChip from './SupportedModelChip.vue'
import type {
  UserAvailableChannel,
  UserAvailableGroup,
  UserChannelPlatformSection,
  UserSupportedModel,
} from '@/api/channels'
import type { GroupPlatform, SubscriptionType } from '@/types'
import { platformBadgeClass } from '@/utils/platformColors'
import { formatScaled } from '@/utils/pricing'
import {
  BILLING_MODE_TOKEN,
  BILLING_MODE_PER_REQUEST,
  BILLING_MODE_IMAGE,
  BILLING_MODE_VIDEO,
} from '@/constants/channel'
import { useAppStore } from '@/stores/app'
import { useClipboard } from '@/composables/useClipboard'
import { hasPeakRate as groupHasPeakRate, formatPeakRateWindow, serverTimezoneLabel } from '@/utils/peak-rate'

const GROUP_PREVIEW_LIMIT = 8

const props = defineProps<{
  columns: {
    name: string
    description: string
    platform: string
    groups: string
    supportedModels: string
  }
  rows: UserAvailableChannel[]
  loading: boolean
  pricingKeyPrefix: string
  noPricingLabel: string
  noModelsLabel: string
  emptyLabel: string
  /** 用户专属倍率（group_id → multiplier）；无专属时由 GroupBadge 仅显示默认倍率。 */
  userGroupRates: Record<number, number>
}>()

void props.columns

const { t } = useI18n()
const appStore = useAppStore()
const { copyToClipboard } = useClipboard()
const expanded = ref<Record<string, boolean>>({})

function exclusiveGroups(section: UserChannelPlatformSection): UserAvailableGroup[] {
  return section.groups.filter((g) => g.is_exclusive)
}

function publicGroups(section: UserChannelPlatformSection): UserAvailableGroup[] {
  return section.groups.filter((g) => !g.is_exclusive)
}

function sectionKey(channelName: string, platform: string, kind: 'ex' | 'pub'): string {
  return `${channelName}::${platform}::${kind}`
}

function isExpanded(key: string): boolean {
  return Boolean(expanded.value[key])
}

function visibleGroups(groups: UserAvailableGroup[], key: string): UserAvailableGroup[] {
  if (isExpanded(key) || groups.length <= GROUP_PREVIEW_LIMIT) return groups
  return groups.slice(0, GROUP_PREVIEW_LIMIT)
}

function hiddenCount(groups: UserAvailableGroup[], key: string): number {
  if (isExpanded(key) || groups.length <= GROUP_PREVIEW_LIMIT) return 0
  return groups.length - GROUP_PREVIEW_LIMIT
}

function canToggleGroups(groups: UserAvailableGroup[]): boolean {
  return groups.length > GROUP_PREVIEW_LIMIT
}

function groupToggleLabel(groups: UserAvailableGroup[], key: string): string {
  if (isExpanded(key)) return t('availableChannels.showLessGroups')
  return t('availableChannels.showMoreGroups', { count: hiddenCount(groups, key) })
}

function toggleGroups(key: string) {
  expanded.value = { ...expanded.value, [key]: !expanded.value[key] }
}

function groupCount(channel: UserAvailableChannel): number {
  return channel.platforms.reduce((sum, section) => sum + section.groups.length, 0)
}

function modelCount(channel: UserAvailableChannel): number {
  const names = new Set<string>()
  for (const section of channel.platforms) {
    for (const model of section.supported_models) {
      if (model.name) names.add(model.name)
    }
  }
  return names.size
}

function hasPeakRate(group: UserAvailableGroup): boolean {
  return groupHasPeakRate(group)
}

function peakRateLabel(group: UserAvailableGroup): string {
  return formatPeakRateWindow(group, serverTimezoneLabel(appStore.cachedPublicSettings?.server_utc_offset))
}

function peakRateTitle(group: UserAvailableGroup): string {
  return t('common.peakRateTooltip', { window: peakRateLabel(group) }) + t('common.peakRateImageNote')
}

function isTokenModel(model: UserSupportedModel) {
  return model.pricing?.billing_mode === BILLING_MODE_TOKEN
}

function inlinePrice(model: UserSupportedModel): string {
  const p = model.pricing
  if (!p) return props.noPricingLabel
  if (p.billing_mode === BILLING_MODE_TOKEN) {
    const input = formatScaled(p.input_price, 1_000_000)
    const output = formatScaled(p.output_price, 1_000_000)
    return `${input} / ${output}`
  }
  if (p.billing_mode === BILLING_MODE_PER_REQUEST && p.per_request_price != null) {
    return `${formatScaled(p.per_request_price, 1)} ${t(props.pricingKeyPrefix + '.unitPerRequest')}`
  }
  if (p.billing_mode === BILLING_MODE_IMAGE && p.image_output_price != null) {
    return `${formatScaled(p.image_output_price, 1)} ${t('availableChannels.perImage')}`
  }
  if (p.billing_mode === BILLING_MODE_VIDEO && p.per_request_price != null) {
    return `${formatScaled(p.per_request_price, 1)} ${t(props.pricingKeyPrefix + '.unitPerSecond')}`
  }
  return p.intervals?.length ? '' : props.noPricingLabel
}

async function copyModel(name: string) {
  await copyToClipboard(name, t('availableChannels.copied'))
}
</script>

<style scoped>
.channels-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.channels-state {
  padding: 56px 0;
  text-align: center;
}

.channel-card {
  overflow: visible;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--surface);
}

.channel-card-header {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px 16px;
  padding: 14px 18px;
  border-bottom: 1px solid var(--border);
}

.channel-name {
  overflow-wrap: anywhere;
  font-size: 15px;
  font-weight: 600;
  color: var(--fg);
  line-height: 1.35;
}

.channel-desc {
  overflow-wrap: anywhere;
  margin-top: 3px;
  max-width: 72ch;
  font-size: 13px;
  color: var(--subtle);
  line-height: 1.5;
}

.channel-summary {
  font: 12px ui-monospace, monospace;
  color: var(--muted);
  white-space: nowrap;
}

.channel-platform-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px 18px 16px;
}

.channel-platform-section + .channel-platform-section {
  border-top: 1px solid var(--border);
}

.channel-platform-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.channel-platform-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border-radius: 5px;
  border-width: 1px;
  padding: 2px 7px;
  font-size: 11px;
  font-weight: 500;
  text-transform: uppercase;
}

.channel-platform-meta {
  font-size: 12px;
  color: var(--muted);
}

.channel-subsection {
  min-width: 0;
}

.channel-subsection-title {
  font-size: 12px;
  font-weight: 500;
  color: var(--subtle);
}

.channel-groups-wrap {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.channel-group-row {
  display: flex;
  min-width: 0;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.channel-group-kind {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 11px;
  font-weight: 500;
}

.channel-group-kind-exclusive {
  color: var(--subtle);
}

.channel-group-kind-public {
  color: var(--muted);
}

.channel-peak-pill {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  border-radius: 4px;
  border: 1px solid var(--border);
  background: var(--card);
  padding: 1px 6px;
  font: 11px ui-monospace, monospace;
  color: var(--subtle);
}

.channel-toggle-btn {
  font-size: 12px;
  color: var(--subtle);
  text-decoration: underline;
  text-underline-offset: 2px;
}

.channel-toggle-btn:hover {
  color: var(--fg);
}

.channel-models-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
}

.channel-models-hint {
  font-size: 11px;
  color: var(--muted);
}

.channel-models-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 430px), 1fr));
  column-gap: 28px;
}

.model-tile {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  border-top: 1px solid var(--border);
  padding-block: 8px;
  text-align: left;
  transition: background-color 0.12s ease;
}

.model-tile:hover,
.model-tile:focus-within {
  background: var(--card);
}

.model-tile-chip {
  min-width: 0;
  flex: 1 1 auto;
}

.model-tier {
  font-size: 11px;
  color: var(--muted);
}

.model-tile-price {
  font: 12px/1.5 ui-monospace, monospace;
  color: var(--subtle);
  overflow-wrap: anywhere;
  max-width: 52%;
  text-align: right;
}

@media (max-width: 640px) {
  .channel-card-header,
  .channel-platform-section {
    padding-inline: 14px;
  }
  .model-tile {
    flex-wrap: wrap;
    gap: 4px 10px;
  }
  .model-tile-chip {
    flex-basis: 100%;
  }
  .model-tile-price {
    max-width: 100%;
    margin-left: auto;
  }
}
</style>

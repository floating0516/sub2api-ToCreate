<template>
  <AppLayout>
    <div class="channels-page">
      <header class="channels-header">
        <div class="channels-heading">
          <h1>{{ t('availableChannels.title') }}</h1>
        </div>
        <div class="channels-actions">
          <div class="channels-search">
            <Icon name="search" size="sm" class="channels-search-icon" />
            <input
              v-model="searchQuery"
              type="search"
              :aria-label="t('availableChannels.searchPlaceholder')"
              :placeholder="t('availableChannels.searchPlaceholder')"
              class="channels-search-input"
            />
          </div>
          <button
            type="button"
            @click="loadChannels"
            :disabled="loading"
            class="btn btn-secondary channels-refresh-btn"
            :title="t('common.refresh', 'Refresh')"
          >
            <Icon name="refresh" size="sm" :class="loading ? 'animate-spin' : ''" />
          </button>
        </div>
      </header>

      <div v-if="platformTabs.length > 1" class="channels-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          :aria-selected="selectedPlatform === 'all'"
          :class="{ active: selectedPlatform === 'all' }"
          @click="selectedPlatform = 'all'"
        >
          {{ t('availableChannels.allPlatforms') }}
          <span>{{ channels.length }}</span>
        </button>
        <button
          v-for="tab in platformTabs"
          :key="tab.platform"
          type="button"
          role="tab"
          :aria-selected="selectedPlatform === tab.platform"
          :class="{ active: selectedPlatform === tab.platform }"
          @click="selectedPlatform = tab.platform"
        >
          <PlatformIcon :platform="tab.platform as GroupPlatform" size="xs" />
          <span class="capitalize">{{ tab.platform }}</span>
          <span class="tab-count">{{ tab.count }}</span>
        </button>
      </div>

      <AvailableChannelsTable
        :columns="columnLabels"
        :rows="filteredChannels"
        :loading="loading"
        :user-group-rates="userGroupRates"
        pricing-key-prefix="availableChannels.pricing"
        :no-pricing-label="t('availableChannels.noPricing')"
        :no-models-label="t('availableChannels.noModels')"
        :empty-label="t('availableChannels.empty')"
      />
    </div>
  </AppLayout>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AppLayout from '@/components/layout/AppLayout.vue'
import Icon from '@/components/icons/Icon.vue'
import PlatformIcon from '@/components/common/PlatformIcon.vue'
import AvailableChannelsTable from '@/components/channels/AvailableChannelsTable.vue'
import userChannelsAPI, { type UserAvailableChannel } from '@/api/channels'
import userGroupsAPI from '@/api/groups'
import { useAppStore } from '@/stores/app'
import { extractApiErrorMessage } from '@/utils/apiError'
import type { GroupPlatform } from '@/types'

const { t } = useI18n()
const appStore = useAppStore()

const channels = ref<UserAvailableChannel[]>([])
const userGroupRates = ref<Record<number, number>>({})
const loading = ref(false)
const searchQuery = ref('')
const selectedPlatform = ref<string>('all')

const platformTabs = computed(() => {
  const counts = new Map<string, number>()
  for (const ch of channels.value) {
    const seen = new Set<string>()
    for (const section of ch.platforms) {
      if (!seen.has(section.platform)) {
        seen.add(section.platform)
        counts.set(section.platform, (counts.get(section.platform) || 0) + 1)
      }
    }
  }
  return Array.from(counts.entries()).map(([platform, count]) => ({ platform, count }))
})

const columnLabels = computed(() => ({
  name: t('availableChannels.columns.name'),
  description: t('availableChannels.columns.description'),
  platform: t('availableChannels.columns.platform'),
  groups: t('availableChannels.columns.groups'),
  supportedModels: t('availableChannels.columns.supportedModels'),
}))

/**
 * 搜索过滤：
 * - 命中渠道名/描述 → 整个渠道（所有 platforms）都保留
 * - 命中平台或分组时保留该平台，只有模型命中时仅展示匹配的模型
 * - 所有 sections 都不匹配时，渠道本身被过滤掉
 */
const filteredChannels = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  const platform = selectedPlatform.value
  return channels.value
    .map((ch) => {
      const platformScoped =
        platform === 'all'
          ? ch.platforms
          : ch.platforms.filter((p) => p.platform === platform)
      if (platformScoped.length === 0) return null
      if (!q) return { ...ch, platforms: platformScoped }
      const nameHit = ch.name.toLowerCase().includes(q)
      const descHit = (ch.description || '').toLowerCase().includes(q)
      if (nameHit || descHit) return { ...ch, platforms: platformScoped }
      const matchingSections = platformScoped.flatMap((p) => {
        if (p.platform.toLowerCase().includes(q) || p.groups.some((g) => g.name.toLowerCase().includes(q))) {
          return [p]
        }
        const models = p.supported_models.filter((m) => m.name.toLowerCase().includes(q))
        return models.length ? [{ ...p, supported_models: models }] : []
      })
      if (matchingSections.length === 0) return null
      return { ...ch, platforms: matchingSections }
    })
    .filter((ch): ch is UserAvailableChannel => ch !== null)
})

async function loadChannels() {
  loading.value = true
  try {
    // 渠道列表和用户专属倍率并发拉取。专属倍率失败不阻塞渠道展示——
    // 失败时只是无法渲染专属倍率角标，降级为仅显示默认倍率。
    const [list, rates] = await Promise.all([
      userChannelsAPI.getAvailable(),
      userGroupsAPI.getUserGroupRates().catch((err: unknown) => {
        console.error('Failed to load user group rates:', err)
        return {} as Record<number, number>
      }),
    ])
    channels.value = list
    if (!platformTabs.value.some(tab => tab.platform === selectedPlatform.value)) {
      selectedPlatform.value = 'all'
    }
    userGroupRates.value = rates
  } catch (err: unknown) {
    appStore.showError(extractApiErrorMessage(err, t('common.error')))
  } finally {
    loading.value = false
  }
}

onMounted(loadChannels)
</script>

<style scoped>
.channels-page {
  color: var(--fg);
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.channels-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 14px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--border);
}

.channels-heading {
  min-width: 0;
}

.channels-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.channels-search {
  position: relative;
  width: 260px;
  max-width: 100%;
}

.channels-search-icon {
  position: absolute;
  left: 10px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--muted);
  pointer-events: none;
}

.channels-search-input {
  width: 100%;
  height: 32px;
  padding: 0 10px 0 32px;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: var(--card);
  color: var(--fg);
  font-size: 13px;
  outline: none;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.channels-search-input::placeholder {
  color: var(--muted);
}

.channels-search-input:focus {
  border-color: var(--fg);
  background: var(--surface);
}

.channels-refresh-btn {
  width: 32px;
  height: 32px;
  min-height: 32px;
  padding: 0;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: var(--card);
  color: var(--fg);
  box-shadow: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.channels-refresh-btn:hover:not(:disabled) {
  background: var(--selected);
}

.channels-tabs {
  display: flex;
  align-items: center;
  gap: 20px;
  border-bottom: 1px solid var(--border);
  margin-top: -10px;
  overflow-x: auto;
}

.channels-tabs button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 10px 0 9px;
  border-bottom: 2px solid transparent;
  color: var(--subtle);
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
  transition: color 0.15s ease, border-color 0.15s ease;
}

.channels-tabs button:hover {
  color: var(--fg);
}

.channels-tabs button.active {
  color: var(--fg);
  border-color: var(--fg);
}

.channels-tabs button > span:last-child,
.channels-tabs .tab-count {
  font: 11px ui-monospace, monospace;
  color: var(--muted);
}

@media (max-width: 640px) {
  .channels-actions {
    width: 100%;
  }
  .channels-search {
    flex: 1;
    width: auto;
  }
}
</style>

<template>
  <AppLayout>
    <div class="space-y-6">
      <div class="flex flex-wrap items-center justify-end gap-2">
        <router-link
          to="/purchase?tab=addon"
          class="btn btn-secondary"
        >
          {{ t('payment.tabAddon') }}
        </router-link>
        <router-link
          to="/purchase?tab=subscription"
          class="btn btn-primary"
        >
          {{ t('nav.buySubscription') }}
        </router-link>
      </div>

      <!-- Loading State -->
      <div v-if="loading" class="flex justify-center py-12">
        <div
          class="h-8 w-8 animate-spin rounded-full border-2 border-primary-500 border-t-transparent"
        ></div>
      </div>

      <!-- Empty State -->
      <div v-else-if="subscriptions.length === 0" class="card p-12 text-center">
        <div
          class="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-gray-100 dark:bg-dark-700"
        >
          <Icon name="creditCard" size="xl" class="text-gray-400" />
        </div>
        <h3 class="mb-2 text-lg font-semibold text-gray-900 dark:text-white">
          {{ t('userSubscriptions.noActiveSubscriptions') }}
        </h3>
        <p class="text-gray-500 dark:text-dark-400">
          {{ t('userSubscriptions.noActiveSubscriptionsDesc') }}
        </p>
        <router-link
          to="/purchase?tab=subscription"
          class="btn btn-primary mt-5"
        >
          {{ t('nav.buySubscription') }}
        </router-link>
      </div>

      <!-- Subscriptions Grid -->
      <div v-else class="grid gap-6 lg:grid-cols-2">
        <div
          v-for="subscription in subscriptions"
          :key="subscription.id"
          class="overflow-hidden rounded-2xl border bg-white dark:bg-dark-800"
          :class="subscriptionBorderClass(subscriptionColorContext(subscription))"
        >
          <div :class="['h-1.5', subscriptionAccentBarClass(subscriptionColorContext(subscription))]" />
          <!-- Header -->
          <div
            class="flex flex-col gap-3 border-b border-gray-100 p-4 sm:flex-row sm:items-start sm:justify-between dark:border-dark-700"
          >
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <h3 class="font-semibold text-gray-900 dark:text-white">
                  {{ subscription.group?.name || `Group #${subscription.group_id}` }}
                </h3>
                <span :class="['rounded-md border px-2 py-0.5 text-[11px] font-medium', subscriptionBadgeClass(subscriptionColorContext(subscription))]">
                  {{ platformLabel(subscription.group?.platform || '') }}
                </span>
              </div>
              <p v-if="subscription.group?.description" class="mt-0.5 text-xs text-gray-500 dark:text-dark-400">
                {{ subscription.group.description }}
              </p>
              <div class="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-gray-400 dark:text-gray-500">
                <span>{{ t('payment.planCard.rate') }}: ×{{ subscription.group?.rate_multiplier ?? 1 }}</span>
                <span v-if="subscriptionHasPeakRate(subscription)" class="text-amber-700 dark:text-amber-300">
                  {{ t('payment.planCard.peakRate') }}: {{ subscriptionPeakRateLabel(subscription) }}
                </span>
              </div>
            </div>
            <div class="flex flex-wrap items-center gap-2 sm:justify-end">
              <span
                :class="[
                  'rounded-full px-2 py-0.5 text-xs font-medium',
                  subscription.status === 'active'
                    ? 'bg-primary-100 text-primary-700 dark:bg-primary-900/40 dark:text-primary-300'
                    : subscription.status === 'expired'
                      ? 'bg-gray-100 text-gray-600 dark:bg-dark-700 dark:text-gray-400'
                      : 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'
                ]"
              >
                {{ t(`userSubscriptions.status.${subscription.status}`) }}
              </span>
              <button
                v-if="subscription.status === 'active'"
                class="rounded-lg border border-primary-200 px-3 py-1.5 text-xs font-semibold text-primary-700 transition-colors hover:bg-primary-50 dark:border-primary-800 dark:text-primary-300 dark:hover:bg-primary-900/30"
                @click="router.push({ path: '/purchase', query: { tab: 'addon', group: String(subscription.group_id) } })"
              >
                {{ t('payment.tabAddon') }}
              </button>
              <button
                v-if="subscription.status === 'active' || subscription.status === 'expired'"
                :class="['rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition-colors', subscriptionButtonClass(subscriptionColorContext(subscription))]"
                @click="router.push({ path: '/purchase', query: { tab: 'subscription', group: String(subscription.group_id) } })"
              >
                {{ t('payment.renewNow') }}
              </button>
            </div>
          </div>

          <!-- Usage Progress -->
          <div class="space-y-4 p-4">
            <!-- Expiration Info -->
            <div v-if="subscription.expires_at" class="flex items-center justify-between text-sm">
              <span class="text-gray-500 dark:text-dark-400">{{
                t('userSubscriptions.expires')
              }}</span>
              <span :class="getExpirationClass(subscription.expires_at)">
                {{ formatExpirationDate(subscription.expires_at) }}
              </span>
            </div>
            <div v-else class="flex items-center justify-between text-sm">
              <span class="text-gray-500 dark:text-dark-400">{{
                t('userSubscriptions.expires')
              }}</span>
              <span class="text-gray-700 dark:text-gray-300">{{
                t('userSubscriptions.noExpiration')
              }}</span>
            </div>

            <div v-if="subscription.addon_summary?.remaining_usd" class="space-y-2 border-t border-gray-100 pt-4 dark:border-dark-700">
              <div class="flex items-center justify-between">
                <span class="text-sm font-medium text-primary-700 dark:text-primary-300">{{ t('userSubscriptions.addonPack') }}</span>
                <span class="text-sm tabular-nums text-gray-500 dark:text-dark-400">
                  ${{ (subscription.addon_summary.used_usd || 0).toFixed(2) }} / ${{ subscription.addon_summary.total_quota_usd.toFixed(2) }}
                </span>
              </div>
              <div class="relative h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-dark-600">
                <div
                  class="absolute inset-y-0 left-0 rounded-full bg-primary-500 transition-all duration-300"
                  :style="{ width: getProgressWidth(subscription.addon_summary.used_usd, subscription.addon_summary.total_quota_usd) }"
                ></div>
              </div>
              <p v-if="subscription.addon_summary.nearest_expires_at" class="text-xs text-gray-500 dark:text-dark-400">
                {{ t('userSubscriptions.addonExpires', { date: formatDateOnly(subscription.addon_summary.nearest_expires_at) }) }}
              </p>
            </div>

            <!-- Daily Usage -->
            <div v-if="subscription.group?.daily_limit_usd" class="space-y-2">
              <div class="flex items-center justify-between">
                <span class="text-sm font-medium text-gray-700 dark:text-gray-300">
                  {{ t('userSubscriptions.daily') }}
                </span>
                <span class="text-sm text-gray-500 dark:text-dark-400">
                  ${{ (subscription.daily_usage_usd || 0).toFixed(2) }} / ${{
                    subscription.group.daily_limit_usd.toFixed(2)
                  }}
                </span>
              </div>
              <div class="relative h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-dark-600">
                <div
                  class="absolute inset-y-0 left-0 rounded-full transition-all duration-300"
                  :class="
                    getProgressBarClass(
                      subscription.daily_usage_usd,
                      subscription.group.daily_limit_usd
                    )
                  "
                  :style="{
                    width: getProgressWidth(
                      subscription.daily_usage_usd,
                      subscription.group.daily_limit_usd
                    )
                  }"
                ></div>
              </div>
              <p
                v-if="subscription.daily_window_start"
                class="text-xs text-gray-500 dark:text-dark-400"
              >
                {{ formatDailyUsageWindow(subscription) }}
              </p>
              <SubscriptionUsageTimeline
                :timeline="getUsageTimeline(subscription.id, 'daily')"
                window="daily"
                :quota-limit="subscription.group.daily_limit_usd"
                :loading="isUsageTimelineLoading(subscription.id, 'daily')"
              />
            </div>

            <!-- Weekly Usage -->
            <div v-if="subscription.group?.weekly_limit_usd" class="space-y-2">
              <div class="flex items-center justify-between">
                <span class="text-sm font-medium text-gray-700 dark:text-gray-300">
                  {{ t('userSubscriptions.weekly') }}
                </span>
                <span class="text-sm text-gray-500 dark:text-dark-400">
                  ${{ (subscription.weekly_usage_usd || 0).toFixed(2) }} / ${{
                    subscription.group.weekly_limit_usd.toFixed(2)
                  }}
                </span>
              </div>
              <div class="relative h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-dark-600">
                <div
                  class="absolute inset-y-0 left-0 rounded-full transition-all duration-300"
                  :class="
                    getProgressBarClass(
                      subscription.weekly_usage_usd,
                      subscription.group.weekly_limit_usd
                    )
                  "
                  :style="{
                    width: getProgressWidth(
                      subscription.weekly_usage_usd,
                      subscription.group.weekly_limit_usd
                    )
                  }"
                ></div>
              </div>
              <p
                v-if="subscription.weekly_window_start"
                class="text-xs text-gray-500 dark:text-dark-400"
              >
                {{
                  t('userSubscriptions.resetIn', {
                    time: formatResetTime(subscription.weekly_window_start, 168)
                  })
                }}
              </p>
              <SubscriptionUsageTimeline
                :timeline="getUsageTimeline(subscription.id, 'weekly')"
                window="weekly"
                :quota-limit="subscription.group.weekly_limit_usd"
                :loading="isUsageTimelineLoading(subscription.id, 'weekly')"
              />
            </div>

            <!-- Monthly Usage -->
            <div v-if="subscription.group?.monthly_limit_usd" class="space-y-2">
              <div class="flex items-center justify-between">
                <span class="text-sm font-medium text-gray-700 dark:text-gray-300">
                  {{ t('userSubscriptions.monthly') }}
                </span>
                <span class="text-sm text-gray-500 dark:text-dark-400">
                  ${{ (subscription.monthly_usage_usd || 0).toFixed(2) }} / ${{
                    subscription.group.monthly_limit_usd.toFixed(2)
                  }}
                </span>
              </div>
              <div class="relative h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-dark-600">
                <div
                  class="absolute inset-y-0 left-0 rounded-full transition-all duration-300"
                  :class="
                    getProgressBarClass(
                      subscription.monthly_usage_usd,
                      subscription.group.monthly_limit_usd
                    )
                  "
                  :style="{
                    width: getProgressWidth(
                      subscription.monthly_usage_usd,
                      subscription.group.monthly_limit_usd
                    )
                  }"
                ></div>
              </div>
              <p
                v-if="subscription.monthly_window_start"
                class="text-xs text-gray-500 dark:text-dark-400"
              >
                {{
                  t('userSubscriptions.resetIn', {
                    time: formatResetTime(subscription.monthly_window_start, 720)
                  })
                }}
              </p>
              <SubscriptionUsageTimeline
                :timeline="getUsageTimeline(subscription.id, 'monthly')"
                window="monthly"
                :quota-limit="subscription.group.monthly_limit_usd"
                :loading="isUsageTimelineLoading(subscription.id, 'monthly')"
              />
            </div>

            <!-- No limits configured - Unlimited badge -->
            <div
              v-if="
                !subscription.group?.daily_limit_usd &&
                !subscription.group?.weekly_limit_usd &&
                !subscription.group?.monthly_limit_usd
              "
              class="flex items-center justify-center rounded-xl bg-gradient-to-r from-primary-50 to-primary-100 py-6 dark:from-primary-900/20 dark:to-primary-800/20"
            >
              <div class="flex items-center gap-3">
                <span class="text-4xl text-primary-600 dark:text-primary-400">∞</span>
                <div>
                  <p class="text-sm font-medium text-primary-700 dark:text-primary-300">
                    {{ t('userSubscriptions.unlimited') }}
                  </p>
                  <p class="text-xs text-primary-600/70 dark:text-primary-400/70">
                    {{ t('userSubscriptions.unlimitedDesc') }}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </AppLayout>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useAppStore } from '@/stores/app'
import subscriptionsAPI from '@/api/subscriptions'
import type {
  SubscriptionUsageTimeline as SubscriptionUsageTimelineData,
  SubscriptionUsageTimelineWindow,
  UserSubscription
} from '@/types'
import AppLayout from '@/components/layout/AppLayout.vue'
import Icon from '@/components/icons/Icon.vue'
import SubscriptionUsageTimeline from '@/components/subscription/SubscriptionUsageTimeline.vue'
import { formatDateOnly, formatDateTimeToMinute } from '@/utils/format'
import { hasPeakRate, formatPeakRateWindow, serverTimezoneLabel } from '@/utils/peak-rate'
import { platformLabel } from '@/utils/platformColors'
import {
  subscriptionAccentBarClass,
  subscriptionBadgeClass,
  subscriptionBorderClass,
  subscriptionButtonClass,
  type SubscriptionColorContext,
} from '@/utils/subscriptionColors'
import {
  getExpirationDateRelation,
  getRemainingDurationParts,
  isOneTimeDailyQuota,
  type RemainingDurationParts
} from '@/utils/subscriptionQuota'

function subscriptionColorContext(subscription: UserSubscription): SubscriptionColorContext {
  return {
    groupName: subscription.group?.name,
    platform: subscription.group?.platform,
  }
}

const { t } = useI18n()
const router = useRouter()
const appStore = useAppStore()

const subscriptions = ref<UserSubscription[]>([])
const loading = ref(true)
const usageTimelines = ref<Record<string, SubscriptionUsageTimelineData | undefined>>({})
const usageTimelineLoading = ref<Record<string, boolean>>({})

function subscriptionHasPeakRate(subscription: UserSubscription): boolean {
  return hasPeakRate(subscription.group)
}

function subscriptionPeakRateLabel(subscription: UserSubscription): string {
  return formatPeakRateWindow(subscription.group, serverTimezoneLabel(appStore.cachedPublicSettings?.server_utc_offset))
}

async function loadSubscriptions() {
  try {
    loading.value = true
    usageTimelines.value = {}
    usageTimelineLoading.value = {}
    const items = await subscriptionsAPI.getMySubscriptions()
    subscriptions.value = items
    void loadUsageTimelines(items)
  } catch (error) {
    console.error('Failed to load subscriptions:', error)
    appStore.showError(t('userSubscriptions.failedToLoad'))
  } finally {
    loading.value = false
  }
}

async function loadUsageTimelines(items: UserSubscription[]) {
  const tasks: Promise<void>[] = []

  for (const subscription of items) {
    if (subscription.group?.daily_limit_usd) {
      tasks.push(loadUsageTimeline(subscription.id, 'daily'))
    }
    if (subscription.group?.weekly_limit_usd) {
      tasks.push(loadUsageTimeline(subscription.id, 'weekly'))
    }
    if (subscription.group?.monthly_limit_usd) {
      tasks.push(loadUsageTimeline(subscription.id, 'monthly'))
    }
  }

  await Promise.allSettled(tasks)
}

async function loadUsageTimeline(subscriptionId: number, window: SubscriptionUsageTimelineWindow) {
  const key = usageTimelineKey(subscriptionId, window)
  usageTimelineLoading.value = { ...usageTimelineLoading.value, [key]: true }

  try {
    const timeline = await subscriptionsAPI.getSubscriptionUsageTimeline(subscriptionId, window)
    usageTimelines.value = { ...usageTimelines.value, [key]: timeline }
  } catch (error) {
    console.warn(`Failed to load ${window} usage timeline for subscription ${subscriptionId}:`, error)
  } finally {
    usageTimelineLoading.value = { ...usageTimelineLoading.value, [key]: false }
  }
}

function usageTimelineKey(subscriptionId: number, window: SubscriptionUsageTimelineWindow): string {
  return `${subscriptionId}:${window}`
}

function getUsageTimeline(subscriptionId: number, window: SubscriptionUsageTimelineWindow) {
  return usageTimelines.value[usageTimelineKey(subscriptionId, window)] || null
}

function isUsageTimelineLoading(subscriptionId: number, window: SubscriptionUsageTimelineWindow): boolean {
  return Boolean(usageTimelineLoading.value[usageTimelineKey(subscriptionId, window)])
}

function getProgressWidth(used: number | undefined, limit: number | null | undefined): string {
  if (!limit || limit === 0) return '0%'
  const percentage = Math.min(((used || 0) / limit) * 100, 100)
  return `${percentage}%`
}

function getProgressBarClass(used: number | undefined, limit: number | null | undefined): string {
  if (!limit || limit === 0) return 'bg-gray-400'
  const percentage = ((used || 0) / limit) * 100
  if (percentage >= 90) return 'bg-[var(--danger)]'
  if (percentage >= 70) return 'bg-[#c89342]'
  return 'bg-[var(--ok)]'
}

function formatExpirationDate(expiresAt: string): string {
  const now = new Date()
  const expires = new Date(expiresAt)
  const diff = expires.getTime() - now.getTime()
  const days = Math.ceil(diff / (1000 * 60 * 60 * 24))
  const relation = getExpirationDateRelation(expires, now)

  if (relation === null) return ''

  if (relation === 'expired') {
    return t('userSubscriptions.status.expired')
  }

  const dateStr = formatDateTimeToMinute(expires)

  if (relation === 'today') {
    return `${dateStr} (${t('common.today')})`
  }
  if (relation === 'tomorrow') {
    return `${dateStr} (${t('common.tomorrow')})`
  }

  return t('userSubscriptions.daysRemaining', { days }) + ` (${dateStr})`
}

function getExpirationClass(expiresAt: string): string {
  const now = new Date()
  const expires = new Date(expiresAt)
  const diff = expires.getTime() - now.getTime()
  const days = Math.ceil(diff / (1000 * 60 * 60 * 24))

  if (diff <= 0) return 'text-red-600 dark:text-red-400 font-medium'
  if (days <= 3) return 'text-red-600 dark:text-red-400'
  if (days <= 7) return 'text-orange-600 dark:text-orange-400'
  return 'text-gray-700 dark:text-gray-300'
}

function formatDurationParts(parts: RemainingDurationParts): string {
  if (parts.days > 0) {
    return `${parts.days}d ${parts.hours}h`
  }

  if (parts.hours > 0) {
    return `${parts.hours}h ${parts.minutes}m`
  }

  return `${parts.minutes}m`
}

function formatDailyUsageWindow(subscription: UserSubscription): string {
  if (isOneTimeDailyQuota(subscription) && subscription.expires_at) {
    const parts = getRemainingDurationParts(subscription.expires_at)
    if (!parts) return t('userSubscriptions.windowNotActive')
    return t('userSubscriptions.quotaEndsIn', { time: formatDurationParts(parts) })
  }

  return t('userSubscriptions.resetIn', {
    time: formatResetTime(subscription.daily_window_start, 24)
  })
}

function formatResetTime(windowStart: string | null, windowHours: number): string {
  if (!windowStart) return t('userSubscriptions.windowNotActive')

  const start = new Date(windowStart)
  const end = new Date(start.getTime() + windowHours * 60 * 60 * 1000)
  const parts = getRemainingDurationParts(end)

  return parts ? formatDurationParts(parts) : t('userSubscriptions.windowNotActive')
}

onMounted(() => {
  loadSubscriptions()
})
</script>

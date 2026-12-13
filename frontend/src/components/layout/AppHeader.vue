<template>
  <header class="glass sticky top-0 z-30 border-b border-gray-200 dark:border-dark-700">
    <div class="flex h-14 items-center justify-between gap-2 px-3 sm:px-5 md:px-6">
      <!-- Left: Mobile Menu Toggle + Page Title -->
      <div class="flex min-w-0 items-center gap-2 sm:gap-3">
        <button
          @click="toggleMobileSidebar"
          class="btn-ghost btn-icon lg:hidden"
          :aria-label="t('common.toggleMenu')"
        >
          <Icon name="menu" size="md" />
        </button>

        <template v-if="!authStore.isAdmin">
          <button class="hidden lg:flex btn-ghost btn-icon" :title="appStore.sidebarCollapsed ? t('nav.expand') : t('nav.collapse')" @click="appStore.toggleSidebar()">
            <Icon name="menu" size="sm" />
          </button>
          <span class="hidden lg:inline border-l border-[var(--border)] pl-4 text-[var(--subtle)]">{{ t('nav.sectionWorkspace') }}</span>
          <Icon name="chevronRight" size="xs" class="hidden lg:block text-[var(--muted)]" />
        </template>
        <div class="min-w-0" :class="{ 'hidden lg:block': authStore.isAdmin }">
          <h1 class="truncate text-[15px] font-semibold tracking-tight text-gray-900 dark:text-dark-50">
            {{ pageTitle }}
          </h1>
        </div>
      </div>

      <!-- Right: Announcements + Language + Theme + PlanMiniBar + BalanceCapsule + User -->
      <div class="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
        <AnnouncementBell v-if="user" />

        <LocaleSwitcher :compact="!authStore.isAdmin" />

        <button
          type="button"
          class="flex h-7 w-7 items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900 dark:text-dark-300 dark:hover:bg-dark-800 dark:hover:text-dark-50"
          :title="isDark ? t('nav.lightMode') : t('nav.darkMode')"
          @click="toggleTheme"
        >
          <Icon v-if="isDark" name="sun" size="sm" />
          <Icon v-else name="moon" size="sm" />
        </button>

        <SubscriptionProgressMini v-if="user && subscriptionFeatureEnabled" />

        <!-- BalanceCapsule (tabular mono) -->
        <div
          v-if="user"
          class="group relative order-first flex h-7 items-center gap-2"
          :class="{ 'hidden sm:flex': authStore.isAdmin }"
        >
          <span class="hidden lg:block text-[var(--subtle)]">{{ t('common.balance') }}</span>
          <span class="font-mono text-xs font-semibold tabular-nums text-gray-900 dark:text-dark-50">
            {{ formatHeaderMoney(availableBalance) }}
          </span>
          <span
            v-if="frozenBalance > 0"
            class="hidden md:block rounded-full bg-gray-100 px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums text-gray-600 dark:bg-dark-800 dark:text-dark-300"
          >
            {{ balanceFrozenLabel }}
          </span>
          <div
            class="pointer-events-none absolute right-0 top-full mt-1.5 hidden w-52 rounded-lg border border-gray-200 bg-paper-surface p-3 text-xs shadow-glass group-hover:block dark:border-dark-700 dark:bg-dark-900"
          >
            <div class="flex items-center justify-between">
              <span class="text-gray-500 dark:text-dark-400">{{ balanceAvailableText }}</span>
              <span class="font-mono font-medium tabular-nums text-gray-900 dark:text-dark-50">
                {{ formatHeaderMoney(availableBalance) }}
              </span>
            </div>
            <div class="mt-1.5 flex items-center justify-between">
              <span class="text-gray-500 dark:text-dark-400">{{ balanceFrozenText }}</span>
              <span class="font-mono font-medium tabular-nums text-gray-600 dark:text-dark-300">
                {{ formatHeaderMoney(frozenBalance) }}
              </span>
            </div>
            <div class="mt-2 border-t border-gray-200 pt-2 dark:border-dark-700">
              <div class="flex items-center justify-between">
                <span class="text-gray-500 dark:text-dark-400">{{ balanceTotalText }}</span>
                <span class="font-mono font-semibold tabular-nums text-gray-900 dark:text-dark-50">
                  {{ formatHeaderMoney(totalBalance) }}
                </span>
              </div>
            </div>
          </div>
        </div>

        <!-- User Dropdown -->
        <Teleport defer :disabled="authStore.isAdmin" to="#workspace-account">
        <div v-if="user" class="relative" ref="dropdownRef" @keydown.esc="closeDropdown">
          <button
            @click="toggleDropdown"
            :aria-expanded="dropdownOpen"
            :class="{ 'w-full justify-center': !authStore.isAdmin }"
            class="flex items-center gap-2 rounded-lg p-1 transition-colors hover:bg-gray-100 dark:hover:bg-dark-800"
            :aria-label="t('common.userMenu')"
          >
            <div
              class="flex h-7 w-7 items-center justify-center overflow-hidden rounded-full bg-gray-900 text-xs font-semibold text-gray-50 dark:bg-dark-50 dark:text-gray-900"
            >
              <img
                v-if="avatarUrl"
                :src="avatarUrl"
                :alt="displayName"
                class="h-full w-full object-cover"
              />
              <span v-else>{{ userInitials }}</span>
            </div>
            <span v-if="!authStore.isAdmin && (!appStore.sidebarCollapsed || appStore.mobileOpen)" class="min-w-0 flex-1 truncate text-left">
              {{ displayName }}
            </span>
            <Icon v-if="authStore.isAdmin || !appStore.sidebarCollapsed || appStore.mobileOpen" name="chevronDown" size="xs" class="text-gray-400" />
          </button>

          <transition name="dropdown">
            <div v-if="dropdownOpen" class="dropdown w-56" :class="authStore.isAdmin ? 'right-0 mt-1.5' : 'bottom-full left-0 mb-2 max-h-[75dvh] overflow-y-auto'">
              <div class="border-b border-gray-200 px-3 py-2.5 dark:border-dark-700">
                <div class="truncate text-[13px] font-semibold text-gray-900 dark:text-dark-50">
                  {{ displayName }}
                </div>
                <div class="truncate font-mono text-[11px] text-gray-500 dark:text-dark-400">
                  {{ user.email }}
                </div>
              </div>

              <!-- Balance (mobile only) -->
              <div class="border-b border-gray-200 px-3 py-2 dark:border-dark-700 sm:hidden">
                <div class="text-[11px] text-gray-500 dark:text-dark-400">
                  {{ t('common.balance') }}
                </div>
                <div class="font-mono text-xs font-semibold tabular-nums text-gray-900 dark:text-dark-50">
                  {{ formatHeaderMoney(availableBalance) }}
                </div>
              </div>

              <div class="py-1">
                <router-link to="/profile" @click="closeDropdown" class="dropdown-item">
                  <Icon name="user" size="sm" />
                  {{ t('nav.profile') }}
                </router-link>

                <router-link to="/keys" @click="closeDropdown" class="dropdown-item">
                  <Icon name="key" size="sm" />
                  {{ t('nav.apiKeys') }}
                </router-link>

                <router-link
                  v-if="modelPlazaEnabled"
                  :to="{ path: '/model-plaza', query: { embedded: '1' } }"
                  @click="closeDropdown"
                  class="dropdown-item"
                >
                  <Icon name="grid" size="sm" />
                  {{ t('nav.modelPlaza') }}
                </router-link>

                <router-link
                  v-for="cm in extraMenuItems"
                  :key="cm.id"
                  :to="`/custom/${cm.id}`"
                  @click="closeDropdown"
                  class="dropdown-item"
                >
                  <Icon name="book" size="sm" />
                  {{ cm.label }}
                </router-link>

                <router-link
                  v-if="authStore.isAdmin && !authStore.isSimpleMode"
                  to="/check-in"
                  @click="closeDropdown"
                  class="dropdown-item"
                >
                  <Icon name="gift" size="sm" />
                  {{ t('nav.dailyCheckin') }}
                </router-link>

                <a
                  v-if="docUrl"
                  :href="docUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  @click="closeDropdown"
                  class="dropdown-item"
                >
                  <Icon name="book" size="sm" />
                  {{ t('nav.docs') }}
                </a>

                <a
                  v-if="authStore.isAdmin"
                  href="https://github.com/Wei-Shaw/sub2api"
                  target="_blank"
                  rel="noopener noreferrer"
                  @click="closeDropdown"
                  class="dropdown-item"
                >
                  <Icon name="externalLink" size="sm" />
                  {{ t('nav.github') }}
                </a>
              </div>

              <div
                v-if="contactInfo"
                class="border-t border-gray-200 px-3 py-2 dark:border-dark-700"
              >
                <div class="flex items-center justify-between gap-2 text-xs text-gray-500 dark:text-dark-400">
                  <span>{{ t('common.contactSupport') }}</span>
                  <span class="truncate font-mono text-gray-900 dark:text-dark-100">{{
                    contactInfo
                  }}</span>
                </div>
              </div>

              <div v-if="showOnboardingButton" class="border-t border-gray-200 py-1 dark:border-dark-700">
                <button @click="handleReplayGuide" class="dropdown-item w-full">
                  <Icon name="infoCircle" size="sm" />
                  {{ $t('onboarding.restartTour') }}
                </button>
              </div>

              <div class="border-t border-gray-200 py-1 dark:border-dark-700">
                <button
                  @click="handleLogout"
                  data-testid="app-header-logout"
                  class="dropdown-item w-full text-[var(--danger)]"
                >
                  <Icon name="arrowLeft" size="sm" />
                  {{ t('nav.logout') }}
                </button>
              </div>
            </div>
          </transition>
        </div>
        </Teleport>
      </div>
    </div>
  </header>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useAppStore, useAuthStore, useOnboardingStore } from '@/stores'
import { useAdminSettingsStore } from '@/stores/adminSettings'
import LocaleSwitcher from '@/components/common/LocaleSwitcher.vue'
import SubscriptionProgressMini from '@/components/common/SubscriptionProgressMini.vue'
import AnnouncementBell from '@/components/common/AnnouncementBell.vue'
import Icon from '@/components/icons/Icon.vue'
import { sanitizeUrl } from '@/utils/url'
import { FeatureFlags, isFeatureFlagEnabled } from '@/utils/featureFlags'
import { resolveRouteMetaKeys } from '@/router/title'
import { resolveSiteBillingMode } from '@/utils/siteBillingMode'
import type { CustomMenuItem } from '@/types'

const router = useRouter()
const route = useRoute()
const { t } = useI18n()
const appStore = useAppStore()
const authStore = useAuthStore()
const adminSettingsStore = useAdminSettingsStore()
const onboardingStore = useOnboardingStore()

const user = computed(() => authStore.user)
const dropdownOpen = ref(false)
const dropdownRef = ref<HTMLElement | null>(null)
const isDark = ref(typeof document !== 'undefined' && document.documentElement.classList.contains('dark'))
let themeObserver: MutationObserver | null = null

const contactInfo = computed(() => appStore.contactInfo)
const docUrl = computed(() => sanitizeUrl(appStore.docUrl))
const modelPlazaEnabled = computed(() => isFeatureFlagEnabled(FeatureFlags.modelPlaza))
const avatarUrl = computed(() => user.value?.avatar_url?.trim() || '')
const availableBalance = computed(() => Number(user.value?.balance || 0))
const frozenBalance = computed(() => Number(user.value?.frozen_balance || 0))
const totalBalance = computed(() => availableBalance.value + frozenBalance.value)
const balanceAvailableText = computed(() =>
  t('common.availableBalance') === 'common.availableBalance' ? '可用余额' : t('common.availableBalance'),
)
const balanceFrozenText = computed(() =>
  t('common.frozenBalance') === 'common.frozenBalance' ? '冻结金额' : t('common.frozenBalance'),
)
const balanceTotalText = computed(() =>
  t('common.totalBalance') === 'common.totalBalance' ? '总余额' : t('common.totalBalance'),
)
const balanceFrozenLabel = computed(() => `${balanceFrozenText.value} ${formatHeaderMoney(frozenBalance.value)}`)

function isQuickStart(item: CustomMenuItem): boolean {
  const label = item.label.trim().toLowerCase()
  const id = item.id.trim().toLowerCase()
  return (
    label === '快速开始' ||
    label === 'quick start' ||
    id === 'quick-start' ||
    id === 'codex-claude-import'
  )
}

const extraMenuItems = computed(() => {
  const items = appStore.cachedPublicSettings?.custom_menu_items ?? []
  return items
    .filter((item) => item.visibility === 'user' && !isQuickStart(item))
    .sort((a, b) => a.sort_order - b.sort_order)
})

const showOnboardingButton = computed(() => {
  return !authStore.isSimpleMode && user.value?.role === 'admin'
})

const userInitials = computed(() => {
  if (!user.value) return ''
  if (user.value.username) {
    return user.value.username.substring(0, 2).toUpperCase()
  }
  if (user.value.email) {
    const localPart = user.value.email.split('@')[0]
    return localPart.substring(0, 2).toUpperCase()
  }
  return ''
})

const displayName = computed(() => {
  if (!user.value) return ''
  return user.value.username || user.value.email?.split('@')[0] || ''
})

const subscriptionFeatureEnabled = computed(() => isFeatureFlagEnabled(FeatureFlags.subscription))

const routeMetaKeys = computed(() =>
  resolveRouteMetaKeys(route, {
    billingMode: resolveSiteBillingMode(appStore.cachedPublicSettings),
  }),
)

const pageTitle = computed(() => {
  if (route.name === 'CustomPage') {
    const id = route.params.id as string
    const publicItems = appStore.cachedPublicSettings?.custom_menu_items ?? []
    const menuItem =
      publicItems.find((item) => item.id === id) ??
      (authStore.isAdmin ? adminSettingsStore.customMenuItems.find((item) => item.id === id) : undefined)
    if (menuItem?.label) return menuItem.label
  }
  const titleKey = routeMetaKeys.value.titleKey
  if (titleKey) {
    return t(titleKey)
  }
  return (route.meta.title as string) || ''
})

function toggleTheme() {
  isDark.value = !isDark.value
  document.documentElement.classList.toggle('dark', isDark.value)
  localStorage.setItem('theme', isDark.value ? 'dark' : 'light')
}

function toggleMobileSidebar() {
  appStore.toggleMobileSidebar()
}

function toggleDropdown() {
  dropdownOpen.value = !dropdownOpen.value
}

function closeDropdown() {
  dropdownOpen.value = false
}

async function handleLogout() {
  closeDropdown()
  try {
    await authStore.logout()
  } catch (error) {
    console.error('Logout error:', error)
  }
  await router.replace('/home')
}

function handleReplayGuide() {
  closeDropdown()
  onboardingStore.replay()
}

function formatHeaderMoney(value: number) {
  if (!Number.isFinite(value)) return '$0.00'
  return `$${value.toFixed(2)}`
}

function handleClickOutside(event: MouseEvent) {
  if (dropdownRef.value && !dropdownRef.value.contains(event.target as Node)) {
    closeDropdown()
  }
}

onMounted(() => {
  document.addEventListener('click', handleClickOutside)
  if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined') {
    themeObserver = new MutationObserver(() => {
      isDark.value = document.documentElement.classList.contains('dark')
    })
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  }
})

onBeforeUnmount(() => {
  document.removeEventListener('click', handleClickOutside)
  themeObserver?.disconnect()
})
</script>

<style scoped>
.dropdown-enter-active,
.dropdown-leave-active {
  transition: all 0.15s ease;
}

.dropdown-enter-from,
.dropdown-leave-to {
  opacity: 0;
  transform: scale(0.98) translateY(-3px);
}
</style>

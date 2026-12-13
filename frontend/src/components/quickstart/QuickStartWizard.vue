<template>
  <div class="quickstart">
    <h1 class="sr-only">{{ t('quickStart.title') }}</h1>
    <nav class="views" :aria-label="t('quickStart.title')">
      <button type="button" :aria-pressed="!guideOpen" @click="guideOpen = false">
        <Icon name="terminal" size="sm" />
        {{ t('quickStart.wizard') }}
      </button>
      <button type="button" :aria-pressed="guideOpen" @click="guideOpen = true">
        <Icon name="book" size="sm" />
        {{ t('quickStart.guide') }}
      </button>
    </nav>

    <KeepAlive>
      <QuickStartGuide v-if="guideOpen" :key="faqSlug" :slug="faqSlug" />
    </KeepAlive>

    <div v-show="!guideOpen" class="setup">
      <nav :aria-label="t('quickStart.wizard')">
        <ol class="steps">
          <li v-for="(step, index) in steps" :key="step.id" :class="{ complete: currentStep > index + 1 }">
            <button
              type="button"
              :aria-current="currentStep === index + 1 ? 'step' : undefined"
              :disabled="!isStepAccessible(index + 1)"
              @click="goToStep(index + 1)"
            >
              <span class="step-index">
                <Icon v-if="currentStep > index + 1" name="check" size="xs" :stroke-width="2.5" />
                <span v-else>{{ index + 1 }}</span>
              </span>
              <span class="step-label">
                {{ step.label }}
                <small v-if="step.id === 'client' && selectedClient">{{ selectedClientLabel }}</small>
                <small v-if="step.id === 'key' && currentStep === 3">{{ selectedKey?.name }}</small>
              </span>
            </button>
          </li>
        </ol>
      </nav>

      <section v-if="currentStep === 1">
        <h2>{{ t('quickStart.clientStep.title') }}</h2>
        <div class="clients">
          <button
            v-for="client in clients"
            :key="client.id"
            type="button"
            class="choice"
            :aria-pressed="selectedClient === client.id"
            @click="selectClient(client.id)"
          >
            <PlatformIcon :platform="client.platform" size="lg" :class="client.platform" />
            <span>
              <strong>{{ t(client.nameKey) }}</strong>
              <small>{{ t(client.descriptionKey) }}</small>
            </span>
            <span class="indicator" aria-hidden="true">
              <Icon v-if="selectedClient === client.id" name="check" size="xs" :stroke-width="3" />
            </span>
          </button>
        </div>

        <h3 class="method-title">{{ t('quickStart.clientStep.methodTitle') }}</h3>
        <div class="methods">
          <label v-for="method in installMethods" :key="method.id">
            <Icon :name="method.icon" size="md" />
            <span>
              <strong>{{ t(method.nameKey) }}</strong>
              <small>{{ t(method.descriptionKey) }}</small>
            </span>
            <input v-model="selectedInstallMethod" type="radio" name="install-method" :value="method.id" />
          </label>
        </div>
        <div class="actions">
          <button type="button" class="btn btn-primary" :disabled="!selectedClient" @click="continueFromClient">
            {{ t('quickStart.actions.continue') }}
            <Icon name="arrowRight" size="sm" class="ml-2" />
          </button>
        </div>
      </section>

      <section v-else-if="currentStep === 2">
        <div class="max-w-2xl">
          <h2>
            {{ t('quickStart.keyStep.title') }}
          </h2>
          <p class="mt-2 text-[13px] leading-6 text-[var(--subtle)]">
            {{ t('quickStart.keyStep.description') }}
          </p>
        </div>

        <div v-if="setupLoading" class="flex min-h-64 items-center justify-center">
          <div class="text-center">
            <div class="mx-auto h-7 w-7 animate-spin rounded-full border-2 border-primary-500 border-t-transparent"></div>
            <p class="mt-3 text-sm text-[var(--subtle)]">
              {{ t('quickStart.keyStep.loading') }}
            </p>
          </div>
        </div>

        <div
          v-else-if="setupError"
          class="mt-6 notice error"
        >
          <div class="flex items-start gap-3">
            <Icon name="exclamationCircle" size="md" class="mt-0.5 flex-none text-inherit" />
            <div>
              <p class="text-sm font-medium text-inherit">
                {{ t('quickStart.keyStep.loadFailed') }}
              </p>
              <button type="button" class="btn btn-secondary btn-sm mt-4" @click="loadSetupData">
                <Icon name="refresh" size="sm" class="mr-2" />
                {{ t('quickStart.keyStep.retry') }}
              </button>
            </div>
          </div>
        </div>

        <template v-else>
          <div
            v-if="!hasFundedCompatibleGroup"
            class="mt-6 notice"
          >
            <div class="flex items-start gap-3">
              <Icon name="exclamationTriangle" size="md" class="mt-0.5 flex-none text-inherit" />
              <div>
                <p class="text-sm font-semibold text-inherit">
                  {{ t('quickStart.keyStep.noFundedGroup') }}
                </p>
                <p class="mt-1 text-sm text-inherit">
                  {{ t('quickStart.keyStep.noCredit') }}
                </p>
                <div class="mt-4 flex flex-wrap gap-3">
                  <RouterLink to="/purchase" class="btn btn-primary btn-sm">
                    {{ t('quickStart.keyStep.recharge') }}
                  </RouterLink>
                  <RouterLink to="/purchase?tab=subscription" class="btn btn-secondary btn-sm">
                    {{ t('quickStart.keyStep.subscribe') }}
                  </RouterLink>
                </div>
              </div>
            </div>
          </div>

          <template v-else>
            <div class="segments mt-5" role="tablist">
              <button
                type="button"
                role="tab"
                :aria-selected="keyMode === 'existing'"
                @click="keyMode = 'existing'"
              >
                {{ t('quickStart.keyStep.existing') }}
              </button>
              <button
                type="button"
                role="tab"
                :aria-selected="keyMode === 'create'"
                @click="keyMode = 'create'"
              >
                {{ t('quickStart.keyStep.create') }}
              </button>
            </div>

            <div v-if="keyMode === 'existing'" class="mt-5">
              <div
                v-if="eligibleKeys.length === 0"
                class="rounded-lg border border-dashed border-[var(--border)] px-5 py-8 text-center"
              >
                <Icon name="key" size="lg" class="mx-auto text-[var(--subtle)]" />
                <p class="mt-3 text-sm text-[var(--subtle)]">
                  {{ t('quickStart.keyStep.noExisting') }}
                </p>
                <button type="button" class="btn btn-secondary btn-sm mt-4" @click="keyMode = 'create'">
                  <Icon name="plus" size="sm" class="mr-2" />
                  {{ t('quickStart.keyStep.create') }}
                </button>
              </div>

              <div v-else class="grid gap-3 lg:grid-cols-2">
                <button
                  v-for="key in eligibleKeys"
                  :key="key.id"
                  type="button"
                  class="choice key-choice"
                  :aria-pressed="selectedKeyId === key.id"
                  @click="selectedKeyId = key.id"
                >
                  <span class="min-w-0">
                    <span class="block truncate text-sm font-semibold text-[var(--fg)]">
                      {{ key.name }}
                    </span>
                    <span class="mt-1 block font-mono text-xs text-[var(--subtle)]">
                      {{ maskQuickStartKey(key.key) }}
                    </span>
                    <span class="mt-3 flex flex-wrap items-center gap-2 text-xs text-[var(--subtle)]">
                      <span>{{ groupForKey(key)?.name }}</span>
                      <span aria-hidden="true">·</span>
                      <span>{{ rateLabel(groupForKey(key)) }}</span>
                    </span>
                  </span>
                  <span
                    class="indicator" aria-hidden="true"
                  >
                    <Icon v-if="selectedKeyId === key.id" name="check" size="xs" :stroke-width="3" />
                  </span>
                </button>
              </div>
            </div>

            <div
              v-else
              class="mt-5"
            >
              <div class="grid gap-5 md:grid-cols-2">
                <label class="block">
                  <span class="mb-2 block text-sm font-medium text-[var(--subtle)]">
                    {{ t('quickStart.keyStep.createName') }}
                  </span>
                  <input
                    v-model="createKeyName"
                    type="text"
                    maxlength="100"
                    class="input w-full"
                    :placeholder="t('quickStart.keyStep.createNamePlaceholder')"
                  />
                </label>
                <label class="block">
                  <span class="mb-2 block text-sm font-medium text-[var(--subtle)]">
                    {{ t('quickStart.keyStep.createGroup') }}
                  </span>
                  <select v-model.number="createGroupId" class="input w-full">
                    <option :value="null" disabled>
                      {{ t('quickStart.keyStep.chooseGroup') }}
                    </option>
                    <option
                      v-for="group in fundedCompatibleGroups"
                      :key="group.id"
                      :value="group.id"
                    >
                      {{ group.name }} · {{ rateLabel(group) }}
                    </option>
                  </select>
                </label>
              </div>
            </div>
          </template>
        </template>

        <div class="mt-6 flex flex-col-reverse gap-3 border-t border-[var(--border)] pt-5 sm:flex-row sm:items-center sm:justify-between">
          <button type="button" class="btn btn-secondary" @click="goToStep(1)">
            <Icon name="arrowLeft" size="sm" class="mr-2" />
            {{ t('quickStart.actions.back') }}
          </button>
          <button
            v-if="hasFundedCompatibleGroup"
            type="button"
            class="btn btn-primary"
            :disabled="!canContinueFromKey || creatingKey || issuingToken"
            @click="continueFromKey"
          >
            <span v-if="creatingKey">{{ t('quickStart.actions.creating') }}</span>
            <span v-else-if="keyMode === 'create'">{{ t('quickStart.actions.createAndContinue') }}</span>
            <span v-else>{{ t('quickStart.actions.continue') }}</span>
            <Icon v-if="!creatingKey" name="arrowRight" size="sm" class="ml-2" />
          </button>
        </div>
      </section>

      <section v-else>
        <div v-if="issuingToken && !installSession" class="flex min-h-80 items-center justify-center">
          <div class="text-center">
            <div class="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-primary-500 border-t-transparent"></div>
            <p class="mt-3 text-sm text-[var(--subtle)]">
              {{ t('quickStart.installStep.issuing') }}
            </p>
          </div>
        </div>

        <template v-else>
          <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div class="max-w-2xl">
              <h2>
                {{ installStepTitle }}
              </h2>
              <p class="mt-2 text-[13px] leading-6 text-[var(--subtle)]">
                {{ installStepDescription }}
              </p>
            </div>
            <button type="button" class="btn btn-secondary btn-sm flex-none" @click="goToStep(2)">
              <Icon name="arrowLeft" size="sm" class="mr-2" />
              {{ t('quickStart.actions.back') }}
            </button>
          </div>

          <div
            v-if="installError"
            class="mt-6 notice error"
          >
            <div class="flex items-start gap-3">
              <Icon name="exclamationCircle" size="md" class="mt-0.5 flex-none text-inherit" />
              <div class="min-w-0">
                <p class="text-sm font-medium text-inherit">
                  {{ installError }}
                </p>
                <button
                  v-if="!installSession"
                  type="button"
                  class="btn btn-secondary btn-sm mt-4"
                  :disabled="issuingToken"
                  @click="issueSelectedKey"
                >
                  <Icon name="refresh" size="sm" class="mr-2" />
                  {{ t('quickStart.keyStep.retry') }}
                </button>
              </div>
            </div>
          </div>

          <template v-if="installSession">
            <div class="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 border-y border-[var(--border)] py-4 text-sm">
              <div class="flex items-center gap-2">
                <span class="text-[var(--subtle)]">
                  {{ t('quickStart.installStep.selectedClient') }}
                </span>
                <span class="font-semibold text-[var(--fg)]">
                  {{ selectedClientLabel }}
                </span>
              </div>
              <div class="flex items-center gap-2">
                <span class="text-[var(--subtle)]">
                  {{ t('quickStart.installStep.selectedMethod') }}
                </span>
                <span class="font-semibold text-[var(--fg)]">
                  {{ selectedInstallMethodLabel }}
                </span>
              </div>
              <div class="flex min-w-0 items-center gap-2">
                <span class="text-[var(--subtle)]">
                  {{ t('quickStart.installStep.selectedKey') }}
                </span>
                <span class="truncate font-semibold text-[var(--fg)]">
                  {{ installSession.key.name }}
                </span>
                <code class="font-mono text-xs text-[var(--subtle)]">
                  {{ installSession.key.prefix }}
                </code>
              </div>
              <div class="ml-auto text-xs text-[var(--subtle)]">
                {{ t('quickStart.installStep.expiresAt', { time: formatDate(installSession.expires_at) }) }}
              </div>
            </div>

            <div
              v-if="installExpired"
              class="mt-5 flex items-center gap-3 notice"
            >
              <Icon name="clock" size="sm" class="flex-none" />
              {{ t('quickStart.installStep.tokenExpired') }}
            </div>

            <template v-if="selectedInstallMethod === 'command'">
              <div class="command mt-5">
                <div class="flex items-center justify-between border-b border-[var(--border)] p-2">
                  <div class="segments" role="tablist">
                    <button
                      type="button"
                      role="tab"
                      :aria-selected="commandPlatform === 'unix'"
                      @click="commandPlatform = 'unix'"
                    >
                      {{ t('quickStart.installStep.unix') }}
                    </button>
                    <button
                      type="button"
                      role="tab"
                      :aria-selected="commandPlatform === 'windows'"
                      @click="commandPlatform = 'windows'"
                    >
                      {{ t('quickStart.installStep.windows') }}
                    </button>
                  </div>
                  <button
                    type="button"
                    class="copy-command"
                    :title="t('quickStart.installStep.copy')"
                    :aria-label="t('quickStart.installStep.copy')"
                    @click="copyCommand"
                  >
                    <Icon name="copy" size="sm" :stroke-width="2" />
                  </button>
                </div>
                <div class="p-4">
                  <code>{{ currentCommand }}</code>
                </div>
              </div>

              <div class="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <a
                  :href="installSession.fallback_url"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="inline-flex items-center text-sm font-medium text-[var(--subtle)] hover:text-[var(--fg)]"
                >
                  {{ t('quickStart.installStep.fallback') }}
                  <Icon name="externalLink" size="sm" class="ml-1.5" />
                </a>
                <button
                  type="button"
                  class="btn btn-secondary btn-sm"
                  :disabled="issuingToken"
                  @click="refreshCommand"
                >
                  <Icon name="refresh" size="sm" class="mr-2" :class="{ 'animate-spin': issuingToken }" />
                  {{ issuingToken ? t('quickStart.installStep.refreshing') : t('quickStart.installStep.refresh') }}
                </button>
              </div>
            </template>

            <template v-else>
              <div class="mt-5 border-y border-[var(--border)] py-7">
                <div class="flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:justify-between">
                  <div class="flex min-w-0 items-start gap-4">
                    <span class="flex h-11 w-11 flex-none items-center justify-center rounded-lg bg-[var(--card)] text-[var(--fg)]">
                      <Icon name="sync" size="md" :stroke-width="2" />
                    </span>
                    <div class="min-w-0">
                      <h3 class="font-semibold text-[var(--fg)]">
                        {{ t('quickStart.installStep.ccSwitchActionTitle') }}
                      </h3>
                      <p class="mt-1 text-[13px] leading-6 text-[var(--subtle)]">
                        {{ t('quickStart.installStep.ccSwitchActionDescription') }}
                      </p>
                    </div>
                  </div>
                  <a
                    :href="installSession.fallback_url"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="btn btn-primary flex-none"
                  >
                    <Icon name="externalLink" size="sm" class="mr-2" />
                    {{ t('quickStart.installStep.openCcSwitch') }}
                  </a>
                </div>
                <p class="mt-4 text-xs leading-5 text-[var(--subtle)]">
                  {{ t('quickStart.installStep.ccSwitchOnlyConfigures') }}
                </p>
              </div>

              <div class="mt-4 flex justify-end">
                <button
                  type="button"
                  class="btn btn-secondary btn-sm"
                  :disabled="issuingToken"
                  @click="refreshCommand"
                >
                  <Icon name="refresh" size="sm" class="mr-2" :class="{ 'animate-spin': issuingToken }" />
                  {{ issuingToken ? t('quickStart.installStep.refreshing') : t('quickStart.installStep.refresh') }}
                </button>
              </div>
            </template>

            <div class="mt-6 border-t border-[var(--border)] pt-6">
              <h3 class="text-sm font-semibold text-[var(--subtle)]">
                {{ installActionsTitle }}
              </h3>
              <div
                class="mt-4 grid gap-3 sm:grid-cols-2"
              >
                <div
                  v-for="item in installActions"
                  :key="item"
                  class="flex items-start gap-2 text-sm leading-5 text-[var(--subtle)]"
                >
                  <Icon name="checkCircle" size="sm" class="mt-0.5 flex-none text-inherit" />
                  <span>{{ item }}</span>
                </div>
              </div>
            </div>

            <div class="mt-6 flex justify-end">
              <button type="button" class="btn btn-primary" @click="showNextSteps = true">
                <Icon name="check" size="sm" class="mr-2" :stroke-width="2.5" />
                {{ selectedInstallMethod === 'command'
                  ? t('quickStart.installStep.done')
                  : t('quickStart.installStep.importDone') }}
              </button>
            </div>

            <div
              v-if="showNextSteps"
              class="mt-5 notice success"
            >
              <h3 class="font-semibold text-inherit">
                {{ t('quickStart.installStep.nextTitle') }}
              </h3>
              <ol class="mt-3 space-y-2 text-[13px] leading-6 text-inherit">
                <li v-for="(item, index) in nextSteps" :key="item">
                  {{ index + 1 }}. {{ item }}
                </li>
              </ol>
            </div>
          </template>
        </template>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import PlatformIcon from '@/components/common/PlatformIcon.vue'
import QuickStartGuide from './QuickStartGuide.vue'
import type { ApiKey, Group } from '@/types'
import type { InstallClient, InstallTokenIssueResult } from '@/api/installTokens'
import { keysAPI, installTokensAPI, userGroupsAPI } from '@/api'
import { useAuthStore } from '@/stores/auth'
import { useAppStore } from '@/stores/app'
import { useClipboard } from '@/composables/useClipboard'
import Icon from '@/components/icons/Icon.vue'
import {
  buildInstallTokenIssueRequest,
  isQuickStartPlatformCompatible,
  maskQuickStartKey
} from '@/utils/quickstart'

withDefaults(defineProps<{
  faqSlug?: string
}>(), {
  faqSlug: 'codex-claude-import'
})

const { t, locale } = useI18n()
const authStore = useAuthStore()
const appStore = useAppStore()
const { copyToClipboard } = useClipboard()

type InstallMethod = 'command' | 'cc-switch'

const currentStep = ref(1)
const maxReachedStep = ref(1)
const selectedClient = ref<InstallClient | ''>('')
const selectedInstallMethod = ref<InstallMethod>('command')
const keyMode = ref<'existing' | 'create'>('existing')
const selectedKeyId = ref<number | null>(null)
const createKeyName = ref('')
const createGroupId = ref<number | null>(null)
const apiKeys = ref<ApiKey[]>([])
const groups = ref<Group[]>([])
const userGroupRates = ref<Record<number, number>>({})
const setupLoading = ref(false)
const setupLoaded = ref(false)
const setupError = ref('')
const creatingKey = ref(false)
const issuingToken = ref(false)
const installError = ref('')
const installSession = ref<InstallTokenIssueResult | null>(null)
const commandPlatform = ref<'unix' | 'windows'>('unix')
const showNextSteps = ref(false)
const now = ref(Date.now())
const guideOpen = ref(false)
let clockTimer: ReturnType<typeof setInterval> | null = null

const steps = computed(() => [
  { id: 'client', label: t('quickStart.steps.client') },
  { id: 'key', label: t('quickStart.steps.key') },
  { id: 'install', label: t('quickStart.steps.install') }
])

const clients = computed(() => [
  {
    id: 'claude-code' as const,
    nameKey: 'quickStart.clientStep.claude',
    descriptionKey: 'quickStart.clientStep.claudeDescription',
    platform: 'anthropic' as const
  },
  {
    id: 'codex' as const,
    nameKey: 'quickStart.clientStep.codex',
    descriptionKey: 'quickStart.clientStep.codexDescription',
    platform: 'openai' as const
  },
  {
    id: 'gemini-cli' as const,
    nameKey: 'quickStart.clientStep.gemini',
    descriptionKey: 'quickStart.clientStep.geminiDescription',
    platform: 'gemini' as const
  }
])

const installMethods = computed(() => [
  {
    id: 'command' as const,
    nameKey: 'quickStart.clientStep.commandMethod',
    descriptionKey: 'quickStart.clientStep.commandMethodDescription',
    icon: 'terminal' as const
  },
  {
    id: 'cc-switch' as const,
    nameKey: 'quickStart.clientStep.ccSwitchMethod',
    descriptionKey: 'quickStart.clientStep.ccSwitchMethodDescription',
    icon: 'sync' as const
  }
])

const groupMap = computed(() => new Map(groups.value.map((group) => [group.id, group])))

const compatibleGroups = computed(() => {
  if (!selectedClient.value) return []
  return groups.value.filter((group) =>
    group.status === 'active' &&
    isQuickStartPlatformCompatible(selectedClient.value as InstallClient, group.platform)
  )
})

const availableBalance = computed(() => {
  const balance = authStore.user?.balance ?? 0
  const frozen = authStore.user?.frozen_balance ?? 0
  return Math.max(0, balance - frozen)
})

function isGroupFunded(group: Group): boolean {
  return authStore.isSimpleMode || group.subscription_type === 'subscription' || availableBalance.value > 0
}

const fundedCompatibleGroups = computed(() => compatibleGroups.value.filter(isGroupFunded))
const fundedGroupIds = computed(() => new Set(fundedCompatibleGroups.value.map((group) => group.id)))
const hasFundedCompatibleGroup = computed(() => fundedCompatibleGroups.value.length > 0)

function groupForKey(key: ApiKey): Group | undefined {
  return key.group || (key.group_id ? groupMap.value.get(key.group_id) : undefined)
}

function isKeyUsable(key: ApiKey): boolean {
  if (key.status !== 'active' || !key.group_id || !fundedGroupIds.value.has(key.group_id)) {
    return false
  }
  if (key.quota > 0 && key.quota_used >= key.quota) {
    return false
  }
  if (key.expires_at && Date.parse(key.expires_at) <= now.value) {
    return false
  }
  const group = groupForKey(key)
  return !!group && !!selectedClient.value &&
    isQuickStartPlatformCompatible(selectedClient.value as InstallClient, group.platform)
}

const eligibleKeys = computed(() => apiKeys.value.filter(isKeyUsable))

const selectedKey = computed(() =>
  apiKeys.value.find((key) => key.id === selectedKeyId.value) || null
)

const canContinueFromKey = computed(() => {
  if (!hasFundedCompatibleGroup.value) return false
  if (keyMode.value === 'existing') {
    return selectedKeyId.value !== null && eligibleKeys.value.some((key) => key.id === selectedKeyId.value)
  }
  return createKeyName.value.trim().length > 0 &&
    createGroupId.value !== null &&
    fundedGroupIds.value.has(createGroupId.value)
})

const selectedClientConfig = computed(() =>
  clients.value.find((client) => client.id === selectedClient.value)
)

const selectedClientLabel = computed(() =>
  selectedClientConfig.value ? t(selectedClientConfig.value.nameKey) : ''
)

const selectedInstallMethodConfig = computed(() =>
  installMethods.value.find((method) => method.id === selectedInstallMethod.value)
)

const selectedInstallMethodLabel = computed(() =>
  selectedInstallMethodConfig.value ? t(selectedInstallMethodConfig.value.nameKey) : ''
)

const installStepTitle = computed(() =>
  t(selectedInstallMethod.value === 'command'
    ? 'quickStart.installStep.title'
    : 'quickStart.installStep.ccSwitchTitle')
)

const installStepDescription = computed(() =>
  t(selectedInstallMethod.value === 'command'
    ? 'quickStart.installStep.description'
    : 'quickStart.installStep.ccSwitchDescription')
)

const currentCommand = computed(() => {
  if (!installSession.value) return ''
  return installSession.value.commands[commandPlatform.value]
})

const installExpired = computed(() =>
  !!installSession.value && Date.parse(installSession.value.expires_at) <= now.value
)

const installSessionMatchesSelection = computed(() =>
  !!installSession.value &&
  keyMode.value === 'existing' &&
  installSession.value.client === selectedClient.value &&
  installSession.value.key.id === selectedKeyId.value
)

const installActionsTitle = computed(() =>
  t(selectedInstallMethod.value === 'command'
    ? 'quickStart.installStep.scriptDoes'
    : 'quickStart.installStep.ccSwitchDoes')
)

const installActions = computed(() =>
  selectedInstallMethod.value === 'command'
    ? [
        t('quickStart.installStep.runtime'),
        t('quickStart.installStep.cli'),
        t('quickStart.installStep.ccSwitch'),
        t('quickStart.installStep.import')
      ]
    : [
        t('quickStart.installStep.ccSwitchValidate'),
        t('quickStart.installStep.ccSwitchOpen'),
        t('quickStart.installStep.ccSwitchImport')
      ]
)

const nextSteps = computed(() =>
  selectedInstallMethod.value === 'command'
    ? [
        t('quickStart.installStep.nextFinishCommand'),
        t('quickStart.installStep.nextRestart', { client: selectedClientLabel.value }),
        t('quickStart.installStep.nextPrompt')
      ]
    : [
        t('quickStart.installStep.nextCheck'),
        t('quickStart.installStep.nextRestart', { client: selectedClientLabel.value }),
        t('quickStart.installStep.nextPrompt')
      ]
)

function selectClient(client: InstallClient) {
  if (selectedClient.value === client) return
  selectedClient.value = client
  selectedKeyId.value = null
  createGroupId.value = null
  createKeyName.value = defaultKeyName(client)
  if (setupLoaded.value) {
    keyMode.value = eligibleKeys.value.length > 0 ? 'existing' : 'create'
  }
  showNextSteps.value = false
}

function defaultKeyName(client: InstallClient): string {
  const label = clients.value.find((item) => item.id === client)
  return label ? `${t(label.nameKey)} ${t('quickStart.title')}` : t('quickStart.title')
}

function isStepAccessible(step: number): boolean {
  if (step < 1 || step > maxReachedStep.value) return false
  return step !== 3 || currentStep.value === 3 || installSessionMatchesSelection.value
}

function goToStep(step: number) {
  if (!isStepAccessible(step)) return
  currentStep.value = step
}

async function continueFromClient() {
  if (!selectedClient.value) return
  currentStep.value = 2
  maxReachedStep.value = Math.max(maxReachedStep.value, 2)
  if (!setupLoaded.value && !setupLoading.value) {
    await loadSetupData()
  }
}

async function loadSetupData() {
  setupLoading.value = true
  setupError.value = ''
  try {
    const refreshUser = authStore.refreshUser().catch(() => null)
    const [keys, availableGroups, rates] = await Promise.all([
      keysAPI.list(1, 1000, { sort_by: 'created_at', sort_order: 'desc' }),
      userGroupsAPI.getAvailable(),
      userGroupsAPI.getUserGroupRates(),
      refreshUser
    ])
    apiKeys.value = keys.items || []
    groups.value = availableGroups || []
    userGroupRates.value = rates || {}
    setupLoaded.value = true
    normalizeKeySelections()
  } catch (error) {
    setupError.value = errorMessage(error)
  } finally {
    setupLoading.value = false
  }
}

function normalizeKeySelections() {
  if (!selectedClient.value) return
  const keys = eligibleKeys.value
  if (!keys.some((key) => key.id === selectedKeyId.value)) {
    selectedKeyId.value = keys[0]?.id ?? null
  }
  if (!fundedGroupIds.value.has(createGroupId.value || 0)) {
    createGroupId.value = fundedCompatibleGroups.value[0]?.id ?? null
  }
  if (keys.length === 0 && keyMode.value === 'existing') {
    keyMode.value = 'create'
  }
}

function rateLabel(group: Group | undefined): string {
  if (!group) return ''
  const rate = userGroupRates.value[group.id] ?? group.rate_multiplier
  const normalized = Number.isInteger(rate) ? rate.toFixed(0) : rate.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')
  return t('quickStart.keyStep.rate', { rate: normalized })
}

async function continueFromKey() {
  if (!canContinueFromKey.value || !selectedClient.value) return
  if (keyMode.value === 'create') {
    await createKeyAndContinue()
    return
  }
  await issueSelectedKey()
}

async function createKeyAndContinue() {
  if (!selectedClient.value || !createGroupId.value || !createKeyName.value.trim()) return
  creatingKey.value = true
  installError.value = ''
  try {
    const group = groupMap.value.get(createGroupId.value)
    const created = await keysAPI.create(createKeyName.value.trim(), createGroupId.value)
    const hydrated: ApiKey = {
      ...created,
      group
    }
    apiKeys.value = [hydrated, ...apiKeys.value.filter((key) => key.id !== hydrated.id)]
    selectedKeyId.value = hydrated.id
    keyMode.value = 'existing'
    await issueSelectedKey()
  } catch (error) {
    appStore.showError(errorMessage(error))
  } finally {
    creatingKey.value = false
  }
}

function previousToken(): string | undefined {
  if (!installSession.value || installExpired.value) return undefined
  return installSession.value.token
}

async function issueSelectedKey() {
  if (!selectedClient.value || !selectedKey.value) return
  currentStep.value = 3
  maxReachedStep.value = 3
  issuingToken.value = true
  installError.value = ''
  showNextSteps.value = false
  const priorToken = previousToken()
  if (priorToken) {
    installSession.value = null
  }
  try {
    installSession.value = await installTokensAPI.issue(
      buildInstallTokenIssueRequest(selectedClient.value, selectedKey.value.id, priorToken)
    )
    now.value = Date.now()
  } catch (error) {
    installSession.value = null
    installError.value = errorMessage(error, 'quickStart.installStep.issueFailed')
  } finally {
    issuingToken.value = false
  }
}

async function refreshCommand() {
  if (!selectedClient.value || !selectedKey.value || issuingToken.value) return
  const priorToken = previousToken()
  issuingToken.value = true
  installError.value = ''
  showNextSteps.value = false
  try {
    installSession.value = await installTokensAPI.issue(
      buildInstallTokenIssueRequest(selectedClient.value, selectedKey.value.id, priorToken)
    )
    now.value = Date.now()
    appStore.showSuccess(t('quickStart.installStep.refresh'))
  } catch (error) {
    if (priorToken) {
      installSession.value = null
    }
    installError.value = errorMessage(error, 'quickStart.installStep.issueFailed')
  } finally {
    issuingToken.value = false
  }
}

async function copyCommand() {
  await copyToClipboard(currentCommand.value, t('quickStart.installStep.copied'))
}

function formatDate(value: string): string {
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return value
  return new Intl.DateTimeFormat(locale.value, {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  }).format(parsed)
}

function errorMessage(error: unknown, fallbackKey = 'quickStart.errors.generic'): string {
  const candidate = error as { reason?: string; message?: string }
  switch (candidate?.reason) {
    case 'no_credit':
      return t('quickStart.errors.noCredit')
    case 'key_disabled':
      return t('quickStart.errors.keyDisabled')
    case 'client_mismatch':
      return t('quickStart.errors.clientMismatch')
    case 'token_expired':
      return t('quickStart.errors.tokenExpired')
    case 'token_used':
      return t('quickStart.errors.tokenUsed')
    case 'token_revoked':
      return t('quickStart.errors.tokenRevoked')
    default:
      return candidate?.message || t(fallbackKey)
  }
}

watch(selectedClient, () => {
  normalizeKeySelections()
})

watch(selectedInstallMethod, () => {
  showNextSteps.value = false
})

watch([eligibleKeys, fundedCompatibleGroups], () => {
  normalizeKeySelections()
})

onMounted(() => {
  clockTimer = setInterval(() => {
    now.value = Date.now()
  }, 30_000)
  void loadSetupData()
})

onUnmounted(() => {
  if (clockTimer) {
    clearInterval(clockTimer)
    clockTimer = null
  }
})
</script>

<style scoped>
.quickstart {
  max-width: 1024px;
  margin: 0 auto 36px;
  color: var(--fg);
  font-size: 13px;
}
.views { display: flex; gap: 26px; border-bottom: 1px solid var(--border); }
.views button {
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 5px 0 14px;
  color: var(--subtle);
  font-weight: 500;
  border-bottom: 2px solid transparent;
  margin-bottom: -1px;
}
.views button:hover, .views [aria-pressed=true] { color: var(--fg); }
.views [aria-pressed=true] { border-color: var(--accent); font-weight: 600; }
.setup { display: grid; grid-template-columns: 21% minmax(0, 1fr); gap: 5%; padding-top: 34px; }
.setup > nav { border-right: 1px solid var(--border); padding-right: 16px; }
.steps li { position: relative; }
.steps li:not(:last-child) { padding-bottom: 22px; }
.steps li:not(:last-child)::after {
  content: "";
  position: absolute;
  top: 32px;
  bottom: 6px;
  left: 12px;
  background: var(--border);
  width: 1px;
}
.steps button { display: flex; width: 100%; text-align: left; gap: 11px; color: var(--subtle); }
.steps button:not(:disabled):hover, .steps button[aria-current] { color: var(--fg); font-weight: 600; }
.steps button:disabled { cursor: default; }
.step-index {
  display: grid;
  place-items: center;
  flex: none;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  border: 1px solid var(--border);
  font: 12px ui-monospace, monospace;
}
[aria-current] .step-index { background: var(--solid); color: var(--solid-fg); border-color: var(--solid); }
.complete .step-index { background: var(--card); color: var(--ok); }
.step-label { min-width: 0; line-height: 26px; }
.step-label small { text-overflow: ellipsis; overflow: hidden; white-space: nowrap; margin-top: 0; }
.setup section { min-width: 0; overflow-wrap: anywhere; }
.setup h2 { font-weight: 600; font-size: 19px; line-height: 26px; }
.method-title { margin-top: 28px; font-size: 15px; font-weight: 600; }
.clients { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin-top: 18px; }
.choice {
  display: flex;
  position: relative;
  min-width: 0;
  padding: 18px;
  text-align: left;
  border: 1px solid var(--border);
  border-radius: 8px;
  transition: background-color 150ms, border-color 150ms;
}
.clients .choice { flex-direction: column; gap: 17px; }
.choice:hover, .methods label:hover { background: var(--card); }
.choice[aria-pressed=true] { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 5%, var(--surface)); }
.clients .choice > svg { width: 28px; height: 28px; }
.anthropic { color: var(--accent); }
.gemini { color: #5087de; }
.indicator {
  display: grid;
  place-items: center;
  flex: none;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 1px solid var(--border);
}
.clients .indicator { position: absolute; right: 15px; top: 16px; }
[aria-pressed=true] .indicator { background: var(--accent); border-color: var(--accent); color: var(--accent-fg); }
.key-choice { justify-content: space-between; gap: 12px; }
.setup strong { display: block; font-weight: 600; font-size: 14px; }
.clients strong { font-size: 15px; }
.setup small { display: block; margin-top: 4px; font-size: 12px; color: var(--subtle); font-weight: 400; line-height: 18px; }
.methods { margin-top: 12px; border-block: 1px solid var(--border); }
.methods label {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 14px;
  align-items: center;
  padding: 16px 12px;
  cursor: pointer;
}
.methods label + label { border-top: 1px solid var(--border); }
.methods input { width: 16px; height: 16px; accent-color: var(--accent); cursor: pointer; }
.actions { display: flex; justify-content: flex-end; margin-top: 22px; }
.actions .btn { min-width: 96px; }
.quickstart button:focus-visible, .methods label:focus-within { outline: 2px solid var(--accent); outline-offset: 2px; }
.segments { display: inline-flex; border-radius: 6px; padding: 3px; background: var(--card); }
.segments button { padding: 6px 12px; font-weight: 500; font-size: 12px; color: var(--subtle); border-radius: 4px; }
.segments button[aria-selected=true], .copy-command:hover { color: var(--fg); background: var(--selected); }
.command { background: var(--card); border: 1px solid var(--border); border-radius: 8px; }
.copy-command { width: 32px; height: 32px; display: grid; place-items: center; color: var(--subtle); border-radius: 5px; }
.command code { white-space: pre-wrap; font: 13px/1.75 ui-monospace, monospace; color: var(--fg); }
.notice { padding: 16px; border-left: 2px solid var(--accent); background: var(--card); }
.notice.error { color: var(--danger); border-color: currentColor; }
.notice.success { border-color: var(--ok); }
@media (max-width: 960px) {
  .setup { display: block; padding-top: 20px; }
  .setup > nav { padding: 0; border: none; margin-bottom: 24px; }
  .steps { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
  .steps li:not(:last-child) { padding: 0; flex: 1; display: flex; align-items: center; gap: 6px; }
  .steps li:not(:last-child)::after { position: static; height: 1px; flex: 1; }
  .steps button { width: auto; gap: 6px; align-items: center; font-size: 12px; }
  .step-label { line-height: 16px; }
  .step-label small { display: none; }
  .step-index { width: 22px; height: 22px; }
}
@media (max-width: 640px) {
  .clients { grid-template-columns: 1fr; gap: 8px; margin-top: 13px; }
  .clients .choice { flex-direction: row; align-items: center; padding: 12px 14px; gap: 12px; }
  .clients .indicator { position: static; margin-left: auto; }
  .clients strong { font-size: 14px; }
  .clients small { margin-top: 0; }
  .methods label { padding-inline: 4px; gap: 10px; }
  .actions .btn { width: 100%; }
  .segments button { padding: 6px 8px; }
}
</style>

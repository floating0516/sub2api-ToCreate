<template>
  <div class="front" data-testid="tocreate-landing">
    <header class="shell">
      <router-link class="brand" to="/">
        <img :src="siteLogo || '/logo.svg'" alt="" />
        <span>{{ siteName }}</span>
      </router-link>
      <nav>
        <router-link v-if="showModelPlazaEntry" to="/model-plaza">{{ t('nav.modelPlaza') }}</router-link>
        <router-link v-if="guide" :to="guide">{{ t('quickStart.title') }}</router-link>
      </nav>
      <div class="actions">
        <LocaleSwitcher compact />
        <button class="theme" :title="isDark ? t('home.switchToLight') : t('home.switchToDark')" @click="$emit('toggle-theme')">
          <Icon :name="isDark ? 'sun' : 'moon'" size="sm" />
        </button>
        <template v-if="!isAuthenticated">
          <button data-testid="landing-login-button" @click="authDialogOpen = true">{{ t('home.login') }}</button>
          <router-link v-if="settings?.registration_enabled && !settings.backend_mode_enabled" class="register" to="/register">
            {{ t('home.redesign.register') }}
          </router-link>
        </template>
        <router-link v-else class="register" :to="dashboardPath">{{ t('home.dashboard') }}</router-link>
      </div>
    </header>

    <main class="shell">
      <div class="primary">
        <h1>{{ siteName }}</h1>
        <p>{{ t('home.redesign.headline') }}</p>
        <div class="ctas">
          <router-link v-if="isAuthenticated" class="start" :to="dashboardPath">
            {{ t('home.goToDashboard') }} <Icon name="arrowRight" />
          </router-link>
          <button v-else class="start" data-testid="landing-primary-cta" @click="authDialogOpen = true">
            {{ t('home.redesign.startNow') }} <Icon name="arrowRight" />
          </button>
          <a v-if="docUrl" class="doc" :href="docUrl" target="_blank" rel="noopener noreferrer">
            {{ t('home.viewDocs') }} <Icon name="arrowRight" size="sm" />
          </a>
          <router-link v-else-if="guide" class="doc" :to="guide">
            {{ t('home.viewDocs') }} <Icon name="arrowRight" size="sm" />
          </router-link>
          <router-link v-else-if="showModelPlazaEntry" class="doc" to="/model-plaza">
            {{ t('nav.modelPlaza') }} <Icon name="arrowRight" size="sm" />
          </router-link>
        </div>
      </div>
      <img class="plane" src="/paper-plane.webp" alt="" width="1200" height="956" fetchpriority="high" />
    </main>

    <div class="shell providers">
      <span v-for="item in providers" :key="item.id" :class="item.id">
        <PlatformIcon :platform="item.id" size="lg" />{{ item.name }}
      </span>
    </div>
    <footer class="shell">
      <span v-if="ready !== null" class="service" :class="{ offline: !ready }">
        {{ ready ? t('home.redesign.ready') : t('home.redesign.unavailable') }}
      </span>
      <button class="endpoint" :title="copied ? t('home.redesign.copiedEndpoint') : t('home.redesign.copyEndpoint')"
        @click="copyToClipboard(endpointUrl, t('home.redesign.copiedEndpoint'))">
        <span>{{ endpointUrl }}</span><Icon :name="copied ? 'check' : 'copy'" size="sm" />
      </button>
    </footer>

    <EmailFirstAuthDialog v-model:open="authDialogOpen" :site-name="siteName" :site-logo="siteLogo" :dashboard-path="dashboardPath" />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAppStore } from '@/stores/app'
import { useClipboard } from '@/composables/useClipboard'
import EmailFirstAuthDialog from '@/components/auth/EmailFirstAuthDialog.vue'
import LocaleSwitcher from '@/components/common/LocaleSwitcher.vue'
import PlatformIcon from '@/components/common/PlatformIcon.vue'
import Icon from '@/components/icons/Icon.vue'

defineProps<{
  siteName: string
  siteLogo: string
  docUrl: string
  isAuthenticated: boolean
  dashboardPath: string
  isDark: boolean
  showModelPlazaEntry: boolean
}>()
defineEmits<{ (event: 'toggle-theme'): void }>()

const { t } = useI18n()
const appStore = useAppStore()
const { copied, copyToClipboard } = useClipboard()
const authDialogOpen = ref(false)
const settings = computed(() => appStore.cachedPublicSettings)
const guide = computed(() => {
  if (!settings.value?.quick_start_installer_enabled) return ''
  const item = settings.value.custom_menu_items?.find(item =>
    item.visibility === 'user' && ['codex-claude-import', 'quick-start'].includes(item.id))
  return item ? '/custom/' + item.id : ''
})
const endpointUrl = computed(() => {
  const configured = settings.value?.api_base_url?.trim() || window.location.origin
  const base = configured.replace(/\/+$/, '')
  return base.endsWith('/v1') ? base : `${base}/v1`
})
const providers = [
  { id: 'openai', name: 'OpenAI' }, { id: 'anthropic', name: 'Claude' },
  { id: 'gemini', name: 'Gemini' }, { id: 'deepseek', name: 'deepseek' },
  { id: 'grok', name: 'Grok' }
] as const

const ready = ref<boolean | null>(null)
const controller = new AbortController()
onMounted(async () => {
  try {
    const response = await fetch('/ready', { signal: controller.signal, cache: 'no-store' })
    ready.value = response.ok && (await response.json()).status === 'ready'
  } catch {
    ready.value = null
  }
})
onBeforeUnmount(() => controller.abort())
</script>

<style scoped>
.front {
  --serif: Georgia, 'Times New Roman', 'Liberation Serif', 'Noto Serif CJK SC', 'Songti SC', serif;
  display: flex;
  flex-direction: column;
  min-height: 100svh;
  background: #f9f8f3;
  color: #211f1c;
}
.shell { width: 84%; max-width: 1420px; margin-inline: auto; }
header, .brand, nav, .actions, main, .ctas, .start, .doc, .providers, .providers span, footer, .service, .endpoint {
  display: flex;
  align-items: center;
}
header { min-height: 96px; gap: 52px; font-size: 15px; }
.brand { gap: 9px; font: 600 28px/1 var(--serif); min-width: 0; }
.brand img { width: 52px; height: 34px; object-fit: cover; border-radius: 6px; mix-blend-mode: multiply; }
.brand span, .endpoint span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
nav { gap: 30px; }
.actions { margin-left: auto; gap: 20px; flex-shrink: 0; }
.theme { display: grid; place-items: center; width: 30px; height: 32px; margin-left: -12px; }
.register { padding: 9px 18px; background: var(--solid); color: var(--solid-fg); border-radius: 8px; font-weight: 500; }
main { position: relative; flex: 1; min-height: 440px; padding-block: 32px; }
.primary { width: 48%; padding-bottom: 22px; }
h1 { font: 500 112px/1 var(--serif); overflow-wrap: anywhere; }
.primary p { font: 500 27px/1.55 var(--serif); margin: 20px 0 43px; }
.ctas { flex-wrap: wrap; gap: 30px; font-size: 16px; font-weight: 500; }
.start { gap: 22px; min-height: 51px; padding: 0 23px 0 25px; border-radius: 8px; background: #bb5132; color: white; }
.start:hover, .register:hover { opacity: .87; }
.doc { gap: 5px; }
.doc svg { transform: rotate(-45deg); }
nav a:hover, .doc:hover, .endpoint:hover { color: var(--accent); }
.plane { position: absolute; right: -2%; width: 56%; height: 96%; top: 0; object-fit: contain; pointer-events: none; }
.providers { border-block: 1px solid var(--border); justify-content: space-between; gap: 24px; padding: 34px 5%; color: #474741; }
.providers span { gap: 8px; font-size: 25px; font-weight: 600; line-height: 1; }
.providers :deep(svg) { width: 30px; height: 30px; }
.providers .anthropic { font: 600 27px var(--serif); }
.providers .gemini { font-weight: 500; }
footer { min-height: 76px; justify-content: space-between; gap: 16px; color: var(--subtle); font-size: 13px; }
.service { gap: 8px; flex-shrink: 0; }
.service::before { content: ''; width: 7px; height: 7px; border-radius: 50%; background: var(--ok); }
.offline::before { background: var(--danger); }
.endpoint { font-family: ui-monospace, monospace; gap: 12px; min-width: 0; margin-left: auto; }
.dark .front { background: var(--bg); color: var(--fg); }
.dark .plane { filter: invert(1) hue-rotate(180deg) saturate(1.3); }
.dark .providers { color: var(--subtle); }
.dark .brand img { mix-blend-mode: normal; }
@media (max-width: 1120px) {
  .shell { width: 89%; }
  h1 { font-size: 85px; }
  .primary p { font-size: 21px; }
  .providers { padding: 32px 2%; }
  .providers span, .providers .anthropic { font-size: 20px; }
  header { gap: 24px; }
  nav, .actions { gap: 15px; }
}
@media (max-width: 800px) {
  header { min-height: 72px; font-size: 13px; gap: 6px; }
  .actions { gap: 12px; }
  nav { display: none; }
  .register { padding: 8px 11px; }
  .brand { font-size: 22px; gap: 4px; }
  .brand img { width: 37px; height: 26px; }
  main { flex-direction: column; text-align: center; justify-content: center; min-height: auto; padding: 38px 0 16px; }
  .primary { width: 100%; padding-bottom: 0; }
  h1 { font-size: 73px; }
  .primary p { font-size: 19px; margin: 10px 0 25px; }
  .ctas { justify-content: center; gap: 22px; font-size: 14px; }
  .start { min-height: 43px; padding-inline: 18px; gap: 12px; }
  .plane { position: static; width: 100%; height: clamp(160px, 37svh, 370px); margin: 23px auto 0; }
  .providers { padding: 20px 6px; gap: 13px 23px; flex-wrap: wrap; justify-content: center; }
  .providers span, .providers .anthropic { font-size: 16px; gap: 4px; }
  .providers :deep(svg) { width: 20px; height: 20px; }
  footer { font-size: 11px; min-height: 55px; }
  .endpoint { gap: 6px; }
}
@media (max-width: 370px) {
  h1 { font-size: 61px; }
  .primary p { font-size: 17px; }
  .providers { gap: 12px 15px; }
  .actions { gap: 7px; }
  .theme { margin-left: -7px; }
  .brand { font-size: 18px; }
}
</style>

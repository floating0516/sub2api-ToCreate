<template>
  <div class="tc-auth-shell">
    <header class="tc-auth-topbar">
      <router-link to="/" class="tc-auth-brand" :aria-label="siteName">
        <img v-if="settingsLoaded" :src="siteLogo || '/logo.svg'" alt="" />
        <span>{{ siteName }}</span>
      </router-link>

      <router-link to="/" class="tc-auth-home">
        <Icon name="arrowLeft" size="xs" />
        <span>{{ t('home.redesign.backHome') }}</span>
      </router-link>
    </header>

    <main class="tc-auth-main">
      <section class="tc-auth-card">
        <div class="tc-auth-form">
          <slot />
        </div>

        <div v-if="$slots.footer" class="tc-auth-footer">
          <slot name="footer" />
        </div>
      </section>

      <p class="tc-auth-copyright">
        &copy; {{ currentYear }} {{ siteName }}
      </p>
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAppStore } from '@/stores'
import Icon from '@/components/icons/Icon.vue'
import { sanitizeUrl } from '@/utils/url'

const { t } = useI18n()
const appStore = useAppStore()

const siteName = computed(() => appStore.siteName || 'Sub2API')
const siteLogo = computed(() =>
  sanitizeUrl(appStore.siteLogo || '', { allowRelative: true, allowDataUrl: true }),
)
const settingsLoaded = computed(() => appStore.publicSettingsLoaded)
const currentYear = computed(() => new Date().getFullYear())

onMounted(() => {
  appStore.fetchPublicSettings()
})
</script>

<style scoped>
.tc-auth-shell {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background-color: var(--bg);
  color: var(--fg);
  font-size: 13px;
}

.tc-auth-topbar {
  width: min(980px, calc(100% - 40px));
  height: 56px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.tc-auth-brand {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--fg);
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0;
}

.tc-auth-brand img {
  width: 18px;
  height: 18px;
  border-radius: 4px;
  object-fit: contain;
}

.tc-auth-home {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--subtle);
  font-size: 12.5px;
  transition: color 150ms ease;
}

.tc-auth-home:hover {
  color: var(--fg);
}

.tc-auth-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 24px 16px 48px;
}

.tc-auth-card {
  width: min(400px, 100%);
  padding: 24px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background-color: var(--surface);
}

.tc-auth-form :deep(h2) {
  color: var(--fg) !important;
  font-size: 22px !important;
  font-weight: 540 !important;
  letter-spacing: 0 !important;
  line-height: 1.2;
}

.tc-auth-form :deep(.input) {
  min-height: 38px;
  border-radius: 8px;
}

.tc-auth-form :deep(.btn) {
  min-height: 36px;
  border-radius: 8px;
}

.tc-auth-footer {
  margin-top: 18px;
  padding-top: 14px;
  border-top: 1px solid var(--border);
  color: var(--subtle);
  text-align: center;
  font-size: 12.5px;
}

.tc-auth-footer :deep(a) {
  color: var(--fg);
  font-weight: 600;
}

.tc-auth-copyright {
  margin: 16px 0 0;
  color: var(--muted);
  font-family: ui-monospace, "IBM Plex Mono", "Geist Mono", SFMono-Regular, Menlo, monospace;
  font-size: 11.5px;
}
</style>

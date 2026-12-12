<template>
  <div class="tc-home" data-testid="tocreate-landing">
    <header class="tc-header">
      <nav class="tc-nav" aria-label="Main navigation">
        <router-link to="/" class="tc-wordmark" :aria-label="siteName">
          <img :src="siteLogo || '/logo.svg'" alt="" />
          <span>{{ siteName }}</span>
        </router-link>

        <div class="tc-nav-actions">
          <router-link
            v-if="showModelPlazaEntry"
            to="/model-plaza"
            class="tc-text-link"
          >
            {{ t('nav.modelPlaza') }}
          </router-link>
          <a
            v-if="docUrl"
            :href="docUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="tc-text-link"
          >
            {{ t('home.docs') }}
          </a>
          <LocaleSwitcher />
          <button
            type="button"
            class="tc-icon-btn"
            :title="isDark ? t('home.switchToLight') : t('home.switchToDark')"
            @click="$emit('toggle-theme')"
          >
            <Icon v-if="isDark" name="sun" size="sm" />
            <Icon v-else name="moon" size="sm" />
          </button>
          <router-link v-if="isAuthenticated" :to="dashboardPath" class="tc-pill-solid">
            <span v-if="userInitial" class="tc-initial">{{ userInitial }}</span>
            {{ t('home.dashboard') }}
          </router-link>
          <button
            v-else
            type="button"
            class="tc-pill-solid"
            data-testid="landing-login-button"
            @click="authDialogOpen = true"
          >
            {{ t('home.login') }}
          </button>
        </div>
      </nav>
    </header>

    <main class="tc-main">
      <section class="tc-hero">
        <h1 class="tc-headline">{{ t('home.redesign.liveGateway') }}</h1>
        <p class="tc-models">{{ t('home.redesign.modelsLine') }}</p>

        <div class="tc-endpoint">
          <CodeSnippet
            :code="endpointUrl"
            :copy-label="t('home.redesign.copyEndpoint')"
            :copied-label="t('home.redesign.copiedEndpoint')"
          />
        </div>

        <div class="tc-cta-row">
          <router-link v-if="isAuthenticated" :to="dashboardPath" class="tc-pill-accent">
            {{ t('home.goToDashboard') }}
            <Icon name="arrowRight" size="xs" />
          </router-link>
          <button
            v-else
            type="button"
            class="tc-pill-accent"
            data-testid="landing-primary-cta"
            @click="authDialogOpen = true"
          >
            {{ t('home.redesign.startNow') }}
            <Icon name="arrowRight" size="xs" />
          </button>
        </div>
      </section>
    </main>

    <footer class="tc-footer">
      <StatusDot status="ok" :label="t('home.redesign.readyForRequests')" />
      <span class="tc-copy">&copy; {{ currentYear }} {{ siteName }}</span>
    </footer>

    <EmailFirstAuthDialog
      v-model:open="authDialogOpen"
      :site-name="siteName"
      :site-logo="siteLogo"
      :dashboard-path="dashboardPath"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAppStore } from '@/stores/app'
import EmailFirstAuthDialog from '@/components/auth/EmailFirstAuthDialog.vue'
import CodeSnippet from '@/components/common/CodeSnippet.vue'
import LocaleSwitcher from '@/components/common/LocaleSwitcher.vue'
import StatusDot from '@/components/common/StatusDot.vue'
import Icon from '@/components/icons/Icon.vue'

defineProps<{
  siteName: string
  siteLogo: string
  siteSubtitle: string
  docUrl: string
  isAuthenticated: boolean
  dashboardPath: string
  userInitial: string
  isDark: boolean
  currentYear: number
  showModelPlazaEntry: boolean
}>()

defineEmits<{
  (event: 'toggle-theme'): void
}>()

const { t } = useI18n()
const appStore = useAppStore()
const authDialogOpen = ref(false)

const endpointUrl = computed(() => {
  const configured = appStore.cachedPublicSettings?.api_base_url?.trim() || window.location.origin
  const base = configured.replace(/\/+$/, '')
  return base.endsWith('/v1') ? base : `${base}/v1`
})
</script>

<style scoped>
.tc-home {
  min-height: 100vh;
  min-height: 100svh;
  display: flex;
  flex-direction: column;
  background-color: var(--bg);
  color: var(--fg);
  font-size: 13px;
  transition: background-color 150ms ease, color 150ms ease;
}

.tc-header {
  border-bottom: 1px solid var(--border);
  background-color: var(--bg);
}

.tc-nav {
  width: min(980px, calc(100% - 40px));
  height: 56px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

/* Mascot strictly 18px brand mark in header (Section 3.1) */
.tc-wordmark {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--fg);
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0;
  min-width: 0;
}

.tc-wordmark img {
  width: 18px;
  height: 18px;
  flex: none;
  border-radius: 4px;
  object-fit: contain;
}

.tc-nav-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.tc-text-link {
  color: var(--subtle);
  font-size: 13px;
  padding: 4px 6px;
  border-radius: 6px;
  transition: color 150ms ease;
}

.tc-text-link:hover {
  color: var(--fg);
}

.tc-icon-btn {
  width: 32px;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--subtle);
  cursor: pointer;
  transition: color 150ms ease, border-color 150ms ease;
}

.tc-icon-btn:hover {
  color: var(--fg);
  border-color: var(--border);
}

/* Section 3.2: Buttons height 32px, pill 999px, weight 600 */
.tc-pill-solid {
  height: 32px;
  padding: 0 14px;
  border: 0;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  background-color: var(--solid);
  color: var(--solid-fg);
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  transition: opacity 150ms ease;
}

.tc-pill-solid:hover {
  opacity: 0.9;
}

.tc-pill-accent {
  height: 32px;
  padding: 0 16px;
  border: 0;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  background-color: var(--accent);
  color: var(--accent-fg);
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  transition: opacity 150ms ease;
}

.tc-pill-accent:hover {
  opacity: 0.92;
}

.tc-initial {
  width: 18px;
  height: 18px;
  border-radius: 999px;
  display: grid;
  place-items: center;
  background-color: var(--accent);
  color: var(--accent-fg);
  font-size: 10px;
  font-weight: 600;
}

.tc-main {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 48px 20px 64px;
}

.tc-hero {
  width: min(440px, 100%);
}


.tc-headline {
  margin: 0;
  color: var(--fg);
  font-size: 28px;
  font-weight: 540;
  letter-spacing: 0;
  line-height: 1.18;
}

.tc-models {
  margin: 8px 0 20px;
  color: var(--subtle);
  font-size: 13px;
}

.tc-endpoint {
  margin-bottom: 18px;
}

.tc-cta-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.tc-footer {
  width: min(980px, calc(100% - 40px));
  height: 52px;
  margin: 0 auto;
  border-top: 1px solid var(--border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  color: var(--muted);
  font-size: 12px;
}

.tc-copy {
  font-family: ui-monospace, "IBM Plex Mono", "Geist Mono", SFMono-Regular, Menlo, monospace;
  font-variant-numeric: tabular-nums;
}

@media (max-width: 540px) {
  .tc-nav {
    gap: 6px;
    min-height: 56px;
    height: auto;
    padding-block: 10px;
  }
  .tc-wordmark span {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .tc-nav-actions {
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 4px;
  }
  .tc-nav-actions a[target="_blank"] {
    display: none;
  }
  .tc-nav,
  .tc-footer {
    width: calc(100% - 28px);
  }
}
</style>

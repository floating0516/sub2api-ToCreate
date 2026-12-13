<template>
  <div class="guide">
    <p v-if="loading" role="status">{{ t('quickStart.faq.loading') }}</p>
    <div v-else-if="failed" role="alert">
      {{ t('quickStart.faq.failed') }}
      <button type="button" class="btn btn-secondary ml-2" @click="loadGuide">
        {{ t('quickStart.keyStep.retry') }}
      </button>
    </div>
    <nav v-if="chapters.length" :aria-label="t('customPage.tableOfContents')">
      <strong>{{ t('customPage.tableOfContents') }}</strong>
      <button
        v-for="(heading, index) in chapters"
        :key="index"
        type="button"
        :aria-current="current === index ? 'location' : undefined"
        @click="jump(index)"
      >{{ heading.textContent }}</button>
      <select class="input" :aria-label="t('customPage.tableOfContents')" :value="current"
        @change="jump(Number(($event.target as HTMLSelectElement).value))">
        <option v-for="(heading, index) in chapters" :key="index" :value="index">
          {{ heading.textContent }}
        </option>
      </select>
    </nav>
    <article ref="article" class="quickstart-faq-content"></article>
    <Teleport v-for="(block, index) in blocks" :key="index" :to="block">
      <button
        type="button"
        class="copy-code"
        :title="t('customPage.copyCode')"
        :aria-label="t('customPage.copyCode')"
        @click="copyToClipboard(block.querySelector('code')?.textContent ?? block.textContent ?? '', t('customPage.copiedCode'))"
      ><Icon name="copy" size="sm" /></button>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref, shallowRef } from 'vue'
import { useEventListener } from '@vueuse/core'
import { useI18n } from 'vue-i18n'
import { marked } from 'marked'
import DOMPurify from 'dompurify'
import { useAuthStore } from '@/stores/auth'
import { useClipboard } from '@/composables/useClipboard'
import { buildApiUrl } from '@/api/client'
import Icon from '@/components/icons/Icon.vue'

const props = defineProps<{ slug: string }>()
const authStore = useAuthStore()
const { t } = useI18n()
const { copyToClipboard } = useClipboard()
const article = ref<HTMLElement>()
const chapters = shallowRef<HTMLHeadingElement[]>([])
const blocks = shallowRef<HTMLPreElement[]>([])
const current = ref(0)
const loading = ref(false)
const failed = ref(false)

function jump(index: number) {
  chapters.value[index]?.scrollIntoView({ block: 'start' })
  current.value = index
}

useEventListener(window, 'scroll', () => {
  if (!article.value?.isConnected) return
  let active = 0
  for (const [index, heading] of chapters.value.entries()) {
    if (heading.getBoundingClientRect().top > 133) break
    active = index
  }
  current.value = active
}, { capture: true, passive: true })

function isRelativeMarkdownAsset(src: string): boolean {
  const trimmed = src.trim()
  if (!trimmed || /^[a-z][a-z0-9+.-]*:/i.test(trimmed) || trimmed.startsWith('//') || trimmed.startsWith('/')) {
    return false
  }
  const [pathPart] = trimmed.split(/([?#].*)/, 2)
  return pathPart
    .split('/')
    .filter((part) => part && part !== '.')
    .every((part) => part !== '..' && !part.includes('\\'))
}

function buildPageImageUrl(src: string): string {
  const trimmed = src.trim()
  const [pathPart, suffix = ''] = trimmed.split(/([?#].*)/, 2)
  const encodedPath = pathPart
    .split('/')
    .filter((part) => part && part !== '.')
    .map((part) => encodeURIComponent(part))
    .join('/')
  return buildApiUrl(`/pages/${encodeURIComponent(props.slug)}/images/${encodedPath}${suffix}`)
}

async function loadGuide() {
  loading.value = true
  failed.value = false
  try {
    const response = await fetch(buildApiUrl(`/pages/${encodeURIComponent(props.slug)}`), {
      headers: authStore.token ? { Authorization: `Bearer ${authStore.token}` } : {}
    })
    if (!response.ok) throw new Error(String(response.status))
    let raw = await response.text()
    raw = raw.replace(
      /!\[([^\]]*)\]\(([^)]+)\)/g,
      (match, alt, src) => isRelativeMarkdownAsset(src)
        ? `![${alt}](${buildPageImageUrl(src)})`
        : match
    )
    const content = DOMPurify.sanitize(marked.parse(raw) as string, {
      RETURN_DOM_FRAGMENT: true,
      ADD_TAGS: ['iframe'],
      ADD_ATTR: ['allowfullscreen', 'frameborder', 'src']
    })
    if (!article.value) return
    content.querySelectorAll('img').forEach(image => { image.loading = 'lazy' })
    article.value.replaceChildren(content)
    chapters.value = Array.from(article.value.querySelectorAll('h2'))
    blocks.value = Array.from(article.value.querySelectorAll('pre'))
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}

onMounted(loadGuide)
</script>

<style scoped>
.guide { display: grid; grid-template-columns: 22% minmax(0, 1fr); gap: 4%; align-items: start; padding-top: 28px; }
.guide > :only-child, .guide > [role] { grid-column: 1 / -1; }
.guide nav { position: sticky; top: 78px; border-right: 1px solid var(--border); padding-right: 14px; }
.guide nav strong { display: block; color: var(--muted); font-size: 12px; margin: 0 8px 10px; }
.guide nav button { display: block; width: 100%; text-align: left; padding: 8px; border-radius: 5px; color: var(--subtle); }
.guide nav button:hover { background: var(--card); }
.guide nav button[aria-current] { background: var(--selected); color: var(--fg); font-weight: 600; }
.guide select { display: none; }
article { font-size: 14px; line-height: 1.8; overflow-wrap: anywhere; min-width: 0; }
article :deep(:is(h1,h2,h3,h4,h5)) { font-weight: 600; line-height: 1.45; margin: 24px 0 12px; scroll-margin-top: 128px; }
article :deep(h1) { margin-top: 0; font-size: 22px; }
article :deep(h2) { font-size: 18px; padding-top: 16px; border-top: 1px solid var(--border); }
article :deep(h3) { font-size: 16px; }
article :deep(:is(p,ul,ol)) { margin-bottom: 14px; }
article :deep(ul) { list-style: disc; padding-left: 20px; }
article :deep(ol) { list-style: decimal; padding-left: 20px; }
article :deep(a) { text-decoration: underline; text-underline-offset: 3px; }
article :deep(blockquote) { border-left: 3px solid var(--accent); padding-left: 14px; color: var(--subtle); }
article :deep(img), article :deep(iframe) { max-width: 100%; margin: 18px auto; border: 1px solid var(--border); border-radius: 7px; }
article :deep(table) { display: block; overflow-x: auto; margin-block: 16px; }
article :deep(:is(th,td)) { padding: 6px 10px; border: 1px solid var(--border); text-align: left; }
article :deep(th), article :deep(code) { background: var(--card); }
article :deep(code) { padding: 2px 4px; border-radius: 4px; font-size: 13px; }
article :deep(pre) { position: relative; border: 1px solid var(--border); background: var(--card); border-radius: 7px; margin-block: 16px; }
article :deep(pre code) { display: block; padding: 14px 44px 14px 14px; overflow-x: auto; }
.copy-code { position: absolute; right: 6px; top: 6px; display: grid; place-items: center; width: 30px; height: 30px; border-radius: 5px; color: var(--subtle); background: var(--card); }
.copy-code:hover { color: var(--fg); background: var(--selected); }
@media (max-width: 850px) {
  .guide { display: block; padding-top: 14px; }
  .guide nav { top: 48px; z-index: 1; background: var(--surface); border: none; padding: 10px 0; margin-bottom: 14px; }
  .guide nav :is(strong,button) { display: none; }
  .guide select { display: block; width: 100%; }
}
</style>

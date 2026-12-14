<template>
  <div class="workspace min-h-screen" :class="{ 'admin-workspace': $route.path.startsWith('/admin/') }">
    <!-- Sidebar -->
    <AppSidebar />

    <!-- Main Content Area -->
    <div
      class="workspace-body relative min-h-screen transition-all duration-150"
      :class="[sidebarCollapsed ? 'lg:ml-[68px]' : 'lg:ml-60']"
    >
      <!-- Header -->
      <AppHeader />

      <!-- Main Content -->
      <main class="workspace-main p-4 md:p-6 lg:p-7">
        <slot />
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import '@/styles/onboarding.css'
import '@/styles/workspace.css'
import '@/styles/admin-workspace.css'
import '@/styles/admin-directory.css'
import { computed, onMounted } from 'vue'
import { useAppStore } from '@/stores'
import { useAuthStore } from '@/stores/auth'
import { useOnboardingTour } from '@/composables/useOnboardingTour'
import { useOnboardingStore } from '@/stores/onboarding'
import AppSidebar from './AppSidebar.vue'
import AppHeader from './AppHeader.vue'

const appStore = useAppStore()
const authStore = useAuthStore()
const sidebarCollapsed = computed(() => appStore.sidebarCollapsed)
const isAdmin = computed(() => authStore.user?.role === 'admin')

const { replayTour } = useOnboardingTour({
  storageKey: isAdmin.value ? 'admin_guide' : 'user_guide',
  autoStart: true
})

const onboardingStore = useOnboardingStore()

onMounted(() => {
  onboardingStore.setReplayCallback(replayTour)
})

defineExpose({ replayTour })
</script>

<template>
  <div class="w-[340px] overflow-hidden bg-white">
    <header class="bg-gradient-to-br from-brand-50 to-white px-5 pb-4 pt-5">
      <div class="flex items-center gap-2">
        <div class="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-brand-600">
          <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 3" stroke-linecap="round" />
          </svg>
        </div>
        <div>
          <h1 class="text-base font-semibold text-gray-900">{{ t('popupTitle') }}</h1>
          <p class="text-xs text-gray-500">CordonTab</p>
        </div>
      </div>
    </header>

    <main class="px-5 pb-5">
      <div v-if="loading" class="py-10 text-center text-sm text-gray-400">
        {{ t('loading') }}
      </div>

      <div v-else-if="error" class="py-4 text-sm text-red-600">
        {{ error }}
      </div>

      <div v-else class="space-y-5">
        <!-- Active mode pill -->
        <div class="mt-4 flex items-center justify-between rounded-full border border-gray-200 bg-gray-100 px-1 py-1">
          <button
            v-for="mode in [workMode, leisureMode, focusMode]"
            :key="mode.id"
            class="flex-1 rounded-full px-2 py-1.5 text-xs font-medium transition-all duration-200"
            :class="
              activeMode?.id === mode.id
                ? 'border border-brand-200 bg-white text-brand-800 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            "
            @click="switchMode(mode.id)"
          >
            {{ t(mode.name) || mode.name }}
          </button>
        </div>

        <!-- Top domains -->
        <section>
          <h2 class="mb-2.5 text-xs font-medium uppercase tracking-wider text-gray-400">
            {{ t('sectionTopDomains') }}
          </h2>
          <div v-if="topDomains.length" class="space-y-2">
            <div
              v-for="(stat, idx) in topDomains"
              :key="stat.domain"
              class="group flex items-center justify-between rounded-xl border border-gray-100 bg-white px-3 py-2.5 shadow-sm transition-all duration-200 hover:border-brand-100 hover:shadow-md"
            >
              <div class="flex items-center gap-2.5">
                <span
                  class="flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-semibold"
                  :class="idx < 3 ? 'border border-brand-200 bg-brand-100 text-brand-800' : 'bg-gray-100 text-gray-500'"
                >
                  {{ idx + 1 }}
                </span>
                <span class="max-w-[120px] truncate text-sm font-medium text-gray-700">{{ stat.domain }}</span>
              </div>
              <span class="text-xs font-medium text-gray-500">{{ formatDuration(stat.totalSeconds) }}</span>
            </div>
          </div>
          <div v-else class="rounded-xl border border-dashed border-gray-200 bg-gray-50 py-6 text-center">
            <p class="text-sm text-gray-400">{{ t('noDataYet') }}</p>
          </div>
        </section>

        <!-- Debug mini info -->
        <div v-if="debugEnabled && activeSessions?.length" class="rounded-2xl border border-brand-100 bg-brand-50 p-3 shadow-sm">
          <div class="mb-2 flex items-center justify-between">
            <div class="flex items-center gap-1.5 text-xs font-semibold text-brand-800">
              <span class="relative flex h-2 w-2">
                <span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-400 opacity-75" />
                <span class="relative inline-flex h-2 w-2 rounded-full bg-brand-500" />
              </span>
              {{ t('debugTracking') }}
            </div>
            <span class="text-[10px] font-medium text-brand-700">{{ activeSessions.length }} session{{ activeSessions.length === 1 ? '' : 's' }}</span>
          </div>
          <div class="space-y-2">
            <div
              v-for="session in activeSessions"
              :key="session.windowId"
              class="rounded-xl border border-brand-100 bg-white px-3 py-2.5 text-xs shadow-sm"
              :class="session.isFocused ? 'ring-1 ring-brand-200' : ''"
            >
              <div class="flex items-center justify-between gap-2">
                <div class="flex min-w-0 items-center gap-1.5">
                  <svg v-if="session.domain" class="h-3.5 w-3.5 shrink-0 text-brand-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
                  </svg>
                  <svg v-else class="h-3.5 w-3.5 shrink-0 text-brand-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                  </svg>
                  <span class="shrink-0 text-gray-500">{{ session.domain ? t('debugDomain') : t('debugUrl') }}:</span>
                  <span class="truncate font-semibold text-gray-900">{{ session.domain || session.url }}</span>
                </div>
                <span v-if="session.isFocused" class="shrink-0 rounded-full border border-brand-200 bg-white px-1.5 py-0.5 text-[9px] font-medium text-brand-800">
                  {{ t('debugFocused') }}
                </span>
              </div>
              <div class="mt-2 space-y-1 text-[10px]">
                <div class="flex items-center gap-1.5">
                  <span class="text-gray-500">{{ t('debugSessionElapsed') }}:</span>
                  <span class="font-mono font-semibold text-gray-900">{{ formatDuration(session.elapsedSeconds) }}</span>
                </div>
                <div class="flex items-center gap-1.5">
                  <span class="text-gray-500">{{ t('debugTodayShort') }}:</span>
                  <span class="inline-flex items-center gap-0.5 rounded-full border border-amber-200 bg-white px-1.5 py-0.5 font-mono font-semibold text-amber-800">
                    <svg class="h-2.5 w-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    {{ formatDuration(session.todaySeconds) }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Open options -->
        <button
          class="flex w-full items-center justify-center gap-1.5 rounded-full border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-600 shadow-sm transition-all duration-200 hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700 hover:shadow"
          @click="openOptions"
        >
          <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
            <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
          {{ t('openOptions') }}
        </button>
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useExtensionState } from '../../composables/useExtensionState';
import { PRESET_MODES } from '../../utils/constants';

const { loading, activeMode, activeSessions, debugEnabled, topDomains, error, switchMode, formatDuration } = useExtensionState();

const workMode = computed(() => PRESET_MODES[0]);
const leisureMode = computed(() => PRESET_MODES[1]);
const focusMode = computed(() => PRESET_MODES[2]);

function t(key: string): string {
  return chrome.i18n.getMessage(key);
}

function openOptions() {
  chrome.runtime.openOptionsPage();
}
</script>

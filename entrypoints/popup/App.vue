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
        <div class="mt-4 flex items-center justify-between rounded-full border border-gray-100 bg-gray-50 px-1 py-1">
          <button
            v-for="mode in [workMode, leisureMode, focusMode]"
            :key="mode.id"
            class="flex-1 rounded-full px-2 py-1.5 text-xs font-medium transition-all duration-200"
            :class="
              activeMode?.id === mode.id
                ? 'bg-white text-brand-700 shadow-sm ring-1 ring-black/5'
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
                  :class="idx < 3 ? 'bg-brand-100 text-brand-700' : 'bg-gray-100 text-gray-500'"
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
        <div v-if="debugEnabled && activeSessions?.length" class="space-y-2">
          <div
            v-for="session in activeSessions"
            :key="session.windowId"
            class="rounded-xl border border-brand-100 bg-brand-50/50 p-3"
          >
            <div class="mb-1.5 flex items-center justify-between">
              <div class="flex items-center gap-1.5 text-xs font-medium text-brand-700">
                <span class="h-2 w-2 rounded-full bg-brand-400" />
                {{ t('debugTracking') }}
              </div>
              <span v-if="session.isFocused" class="rounded-full bg-brand-100 px-1.5 py-0.5 text-[10px] font-medium text-brand-700">
                {{ t('debugFocused') }}
              </span>
            </div>
            <div class="truncate text-xs font-mono text-gray-600">{{ session.domain || session.url }}</div>
            <div class="mt-1 flex justify-between text-xs text-gray-500">
              <span>{{ formatDuration(session.elapsedSeconds) }}</span>
              <span>{{ t('debugToday') }} {{ formatDuration(session.todaySeconds) }}</span>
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

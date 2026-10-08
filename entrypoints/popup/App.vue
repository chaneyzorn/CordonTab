<template>
  <div class="w-80 p-4">
    <div class="mb-4 flex items-center justify-between">
      <h1 class="text-lg font-bold text-indigo-600">{{ t('popupTitle') }}</h1>
      <span
        v-if="activeMode"
        class="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-medium text-indigo-700"
      >
        {{ t(activeMode.name) || activeMode.name }}
      </span>
    </div>

    <div v-if="loading" class="py-8 text-center text-sm text-gray-500">
      {{ t('loading') }}
    </div>

    <div v-else-if="error" class="py-4 text-sm text-red-600">
      {{ error }}
    </div>

    <div v-else>
      <div class="mb-4">
        <h2 class="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
          {{ t('sectionTopDomains') }}
        </h2>
        <ul v-if="topDomains.length" class="space-y-2">
          <li
            v-for="stat in topDomains"
            :key="stat.domain"
            class="flex items-center justify-between rounded-lg bg-gray-50 px-3 py-2"
          >
            <span class="truncate text-sm font-medium text-gray-700">{{ stat.domain }}</span>
            <span class="text-xs text-gray-500">{{ formatDuration(stat.totalSeconds) }}</span>
          </li>
        </ul>
        <p v-else class="text-sm text-gray-400">{{ t('noDataYet') }}</p>
      </div>

      <div class="mb-4">
        <h2 class="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
          {{ t('sectionModes') }}
        </h2>
        <div class="grid grid-cols-3 gap-2">
          <button
            v-for="mode in [workMode, leisureMode, focusMode]"
            :key="mode.id"
            class="rounded-lg border px-2 py-2 text-xs font-medium transition"
            :class="
              activeMode?.id === mode.id
                ? 'border-indigo-600 bg-indigo-600 text-white'
                : 'border-gray-200 bg-white text-gray-700 hover:border-indigo-300 hover:bg-indigo-50'
            "
            @click="switchMode(mode.id)"
          >
            {{ t(mode.name) || mode.name }}
          </button>
        </div>
      </div>

      <button
        class="w-full rounded-lg bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-200"
        @click="openOptions"
      >
        {{ t('openOptions') }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useExtensionState } from '../../composables/useExtensionState';
import { PRESET_MODES } from '../../utils/constants';

const { loading, activeMode, topDomains, error, switchMode, formatDuration } = useExtensionState();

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

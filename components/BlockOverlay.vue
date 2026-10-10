<template>
  <div
    class="fixed inset-0 z-[2147483647] flex flex-col items-center justify-center bg-gray-900/40 p-6 text-center backdrop-blur-md"
  >
    <div
      class="w-full max-w-sm rounded-2xl border border-gray-100 bg-white p-8 shadow-2xl"
    >
      <div v-if="modeName" class="mb-4 flex justify-center">
        <span class="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 py-2 pl-2.5 pr-4 text-xl font-semibold text-brand-700">
          <span class="flex h-6 w-6 items-center justify-center rounded-full bg-white text-brand-600 shadow-sm">
            <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </span>
          {{ displayModeName }}
        </span>
      </div>

      <h2 class="mb-6 text-2xl font-semibold text-gray-900">{{ blockTitle }}</h2>

      <div class="mb-6 space-y-3 rounded-2xl border border-gray-100 bg-gray-50 p-4 text-left text-sm">
        <div class="flex items-center gap-3">
          <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-brand-500 shadow-sm">
            <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
            </svg>
          </div>
          <div class="min-w-0 flex-1">
            <div class="text-[10px] text-gray-400">{{ t('labelDomain') }}</div>
            <div class="truncate font-medium text-gray-800">{{ domain }}</div>
          </div>
        </div>

        <div class="flex items-center gap-3">
          <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-brand-500 shadow-sm">
            <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div class="min-w-0 flex-1">
            <div class="text-[10px] text-gray-400">{{ t('labelUsed') }}</div>
            <div class="font-medium text-gray-800">{{ formatDuration(usedSeconds) }}</div>
          </div>
        </div>

        <div v-if="limitSeconds" class="space-y-2 rounded-xl border border-gray-100 bg-white p-3">
          <div class="flex items-center justify-between">
            <span class="text-[10px] text-gray-400">{{ t('labelLimit') }}</span>
            <span class="font-medium text-gray-800">{{ formatDuration(limitSeconds) }}</span>
          </div>
          <div class="h-2 w-full overflow-hidden rounded-full bg-gray-100">
            <div
              class="h-full rounded-full bg-brand-400 transition-all duration-500"
              :style="{ width: `${Math.min(100, Math.round((usedSeconds / limitSeconds) * 100))}%` }"
            />
          </div>
        </div>
      </div>

      <div class="flex flex-col gap-4">
        <button
          class="rounded-full bg-brand-400 px-5 py-3 text-sm font-semibold text-white shadow-sm shadow-brand-400/20 transition-all duration-200 hover:bg-brand-500 hover:shadow-md hover:shadow-brand-500/25"
          @click="$emit('close')"
        >
          {{ t('blockCloseTab') }}
        </button>

        <div class="space-y-2">
          <div class="text-xs font-medium text-gray-500">{{ t('temporaryAllow') }}</div>
          <div class="grid grid-cols-4 gap-2">
            <button
              v-for="m in overrideOptions"
              :key="m"
              class="rounded-full border border-amber-200 bg-white px-1 py-2 text-xs font-semibold text-amber-700 shadow-sm transition-all duration-200 hover:bg-amber-50 hover:text-amber-800"
              @click="$emit('override', m)"
            >
              {{ m }}{{ t('minutesShort') }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { formatDuration } from '../utils/time';
import type { Rule } from '../db/types';

const props = defineProps<{
  rule: Rule;
  domain: string;
  usedSeconds: number;
  limitSeconds?: number;
  modeName: string;
  reason: 'limit' | 'schedule' | 'always';
  overrideOptions: number[];
}>();

defineEmits<{
  close: [];
  override: [minutes: number];
}>();

function t(key: string): string {
  return chrome.i18n.getMessage(key);
}

// Preset mode names are i18n keys; custom mode names are user text.
const displayModeName = computed(() => {
  return chrome.i18n.getMessage(props.modeName) || props.modeName;
});

const blockTitle = computed(() => {
  const key =
    props.reason === 'limit'
      ? 'blockTitleLimit'
      : props.reason === 'schedule'
        ? 'blockTitleSchedule'
        : 'blockTitleAlways';
  return t(key);
});
</script>

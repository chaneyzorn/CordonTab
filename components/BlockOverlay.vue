<template>
  <div
    class="fixed inset-0 z-[2147483647] flex flex-col items-center justify-center bg-amber-900/85 p-6 text-center text-white backdrop-blur-sm"
  >
    <div class="max-w-md rounded-2xl bg-white p-8 shadow-2xl ring-1 ring-amber-200">
      <div class="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-amber-100">
        <svg class="h-8 w-8 text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
          <path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      </div>

      <h2 class="mb-2 text-2xl font-bold text-gray-900">{{ t('blockTitle') }}</h2>
      <p class="mb-6 text-gray-600">
        {{ blockMessage }}
      </p>

      <div class="mb-6 rounded-lg bg-amber-50 p-4 text-sm ring-1 ring-amber-100">
        <div class="flex justify-between">
          <span class="text-gray-500">{{ t('labelDomain') }}</span>
          <span class="font-medium text-gray-900">{{ domain }}</span>
        </div>
        <div class="mt-2 flex justify-between">
          <span class="text-gray-500">{{ t('labelUsed') }}</span>
          <span class="font-medium text-gray-900">{{ formatDuration(usedSeconds) }}</span>
        </div>
        <div v-if="limitSeconds" class="mt-2 flex justify-between">
          <span class="text-gray-500">{{ t('labelLimit') }}</span>
          <span class="font-medium text-gray-900">{{ formatDuration(limitSeconds) }}</span>
        </div>
      </div>

      <div class="flex flex-col gap-3">
        <button
          class="rounded-lg bg-amber-500 px-5 py-2.5 font-semibold text-white transition hover:bg-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-400"
          @click="$emit('close')"
        >
          {{ t('blockCloseTab') }}
        </button>
        <button
          class="rounded-lg bg-brand-500 px-5 py-2.5 font-medium text-white transition hover:bg-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-400"
          @click="$emit('override', overrideMinutes)"
        >
          {{ overrideLabel }}
        </button>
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
  overrideMinutes: number;
}>();

defineEmits<{
  close: [];
  override: [minutes: number];
}>();

function t(key: string): string {
  return chrome.i18n.getMessage(key);
}

const blockMessage = computed(() => {
  return chrome.i18n.getMessage('blockMessage', [props.domain, formatDuration(props.usedSeconds), formatDuration(props.limitSeconds || 0)]);
});

const overrideLabel = computed(() => {
  return chrome.i18n.getMessage('blockOverride', [String(props.overrideMinutes)]);
});
</script>

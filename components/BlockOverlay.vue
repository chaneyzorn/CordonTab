<template>
  <div
    class="fixed inset-0 z-[2147483647] flex flex-col items-center justify-center bg-amber-500/10 p-6 text-center text-white backdrop-blur-md"
  >
    <div
      class="max-w-sm w-full rounded-3xl border border-white/60 bg-white/95 p-8 shadow-2xl shadow-amber-900/10"
    >
      <div
        class="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-400 shadow-lg shadow-orange-400/25"
      >
        <svg class="h-8 w-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
          <path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      </div>

      <h2 class="mb-2 text-2xl font-semibold text-gray-900">{{ t('blockTitle') }}</h2>
      <p class="mb-6 text-sm leading-relaxed text-gray-500">
        {{ blockMessage }}
      </p>

      <div class="mb-6 space-y-2 rounded-2xl bg-gray-50 p-4 text-left text-sm">
        <div class="flex justify-between">
          <span class="text-gray-400">{{ t('labelDomain') }}</span>
          <span class="font-medium text-gray-800">{{ domain }}</span>
        </div>
        <div class="flex justify-between">
          <span class="text-gray-400">{{ t('labelUsed') }}</span>
          <span class="font-medium text-gray-800">{{ formatDuration(usedSeconds) }}</span>
        </div>
        <div v-if="limitSeconds" class="flex justify-between">
          <span class="text-gray-400">{{ t('labelLimit') }}</span>
          <span class="font-medium text-gray-800">{{ formatDuration(limitSeconds) }}</span>
        </div>
      </div>

      <div class="flex flex-col gap-3">
        <button
          class="rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-orange-400/25 transition-all duration-200 hover:from-amber-500 hover:to-orange-500 hover:shadow-xl hover:shadow-orange-400/30 focus:outline-none focus:ring-2 focus:ring-orange-300"
          @click="$emit('close')"
        >
          {{ t('blockCloseTab') }}
        </button>
        <button
          class="rounded-xl bg-brand-50 px-5 py-3 text-sm font-semibold text-brand-600 transition-all duration-200 hover:bg-brand-100 focus:outline-none focus:ring-2 focus:ring-brand-200"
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

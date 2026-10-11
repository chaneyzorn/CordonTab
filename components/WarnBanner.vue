<template>
  <div
    class="fixed left-0 right-0 top-0 z-[2147483647] flex justify-center px-4 pt-3"
    style="animation: cordontab-banner-in 0.3s ease-out"
  >
    <div
      class="flex max-w-xl items-center gap-3 rounded-full border border-amber-200 bg-white/95 py-2 pl-3 pr-2 shadow-lg shadow-gray-900/5 backdrop-blur"
    >
      <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-600">
        <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="M12 9v4m0 4h.01M12 3l9.5 16.5a1 1 0 01-.87 1.5H3.37a1 1 0 01-.87-1.5L12 3z"
          />
        </svg>
      </span>
      <span class="truncate text-xs text-gray-600">
        <span class="font-medium text-gray-800">{{ displayName(rule.name) }}</span>
        · {{ domain }}
        <template v-if="limitSeconds">
          · {{ formatDuration(usedSeconds) }} / {{ formatDuration(limitSeconds) }}</template
        >
      </span>
      <BrandMark
        class="shrink-0 border-l border-gray-100 pl-2"
        icon-class="h-3 w-3"
        text-class="text-[10px] text-gray-400"
      />
      <button
        class="shrink-0 rounded-full p-1 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
        @click="$emit('dismiss')"
      >
        <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
          <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Rule } from '../db/types';
import { displayName } from '../utils/i18n';
import { formatDuration } from '../utils/time';
import BrandMark from './BrandMark.vue';

defineProps<{
  rule: Rule;
  domain: string;
  usedSeconds: number;
  limitSeconds?: number;
}>();

defineEmits<{
  dismiss: [];
}>();
</script>

<style>
@keyframes cordontab-banner-in {
  from {
    transform: translateY(-100%);
    opacity: 0;
  }
  to {
    transform: translateY(0);
    opacity: 1;
  }
}
</style>

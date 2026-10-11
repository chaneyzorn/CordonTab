<template>
  <div class="mb-6 space-y-3 rounded-2xl border border-gray-100 bg-gray-50 p-4 text-left text-sm">
    <div class="flex items-center gap-3">
      <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-brand-500 shadow-sm">
        <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9"
          />
        </svg>
      </div>
      <div class="min-w-0 flex-1">
        <div class="text-[10px] text-gray-400">{{ t('labelDomain') }}</div>
        <div class="truncate font-medium text-gray-800">{{ domain }}</div>
      </div>
    </div>

    <div v-if="ruleName" class="flex items-center gap-3">
      <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-brand-500 shadow-sm">
        <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="M9.568 3H5.25A2.25 2.25 0 003 5.25v4.318c0 .597.237 1.17.659 1.591l9.581 9.581c.699.699 1.78.872 2.607.33a18.095 18.095 0 005.223-5.223c.542-.827.369-1.908-.33-2.607L11.16 3.66A2.25 2.25 0 009.568 3z"
          />
          <path stroke-linecap="round" stroke-linejoin="round" d="M6 6h.008v.008H6V6z" />
        </svg>
      </div>
      <div class="min-w-0 flex-1">
        <div class="text-[10px] text-gray-400">{{ t('labelRule') }}</div>
        <div class="truncate font-medium text-gray-800">{{ displayRuleName }}</div>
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
          :style="{
            width: `${Math.min(100, Math.round((usedSeconds / limitSeconds) * 100))}%`,
          }"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { displayName } from '../utils/i18n';
import { formatDuration } from '../utils/time';

const props = withDefaults(
  defineProps<{
    domain: string;
    ruleName?: string;
    usedSeconds?: number;
    limitSeconds?: number;
  }>(),
  { ruleName: '', usedSeconds: 0 },
);

const displayRuleName = computed(() => displayName(props.ruleName));

function t(key: string): string {
  return chrome.i18n.getMessage(key);
}
</script>

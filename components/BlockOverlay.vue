<template>
  <div
    class="fixed inset-0 z-[2147483647] flex flex-col items-center justify-center bg-gray-900/40 p-6 text-center backdrop-blur-md"
  >
    <div class="w-full max-w-sm rounded-2xl border border-gray-100 bg-white p-8 shadow-2xl">
      <div class="mb-4 flex justify-center">
        <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-500">
          <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="9" />
            <path stroke-linecap="round" stroke-linejoin="round" d="M10 9v6M14 9v6" />
          </svg>
        </div>
      </div>

      <h2 class="mb-3 text-xl font-semibold text-gray-900">{{ blockTitle }}</h2>

      <div v-if="modeName" class="mb-5 flex justify-center">
        <span
          class="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700"
        >
          {{ displayModeName }}
        </span>
      </div>

      <RuleInfoCard :domain="domain" :rule-name="rule.name" :used-seconds="usedSeconds" :limit-seconds="limitSeconds" />

      <div class="flex flex-col gap-4">
        <button
          class="rounded-full bg-brand-400 px-5 py-3 text-sm font-semibold text-white shadow-sm shadow-brand-400/20 transition-all duration-200 hover:bg-brand-500 hover:shadow-md hover:shadow-brand-500/25"
          @click="$emit('close')"
        >
          {{ t('blockCloseTab') }}
        </button>

        <div v-if="allowOverride" class="space-y-2">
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

      <div class="mt-5 flex justify-center">
        <BrandMark slogan />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import BrandMark from './BrandMark.vue';
import RuleInfoCard from './RuleInfoCard.vue';
import type { Rule } from '../db/types';

const props = withDefaults(
  defineProps<{
    rule: Rule;
    domain: string;
    usedSeconds: number;
    limitSeconds?: number;
    modeName: string;
    reason: 'limit' | 'schedule' | 'always';
    overrideOptions: number[];
    allowOverride?: boolean;
  }>(),
  { allowOverride: true },
);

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

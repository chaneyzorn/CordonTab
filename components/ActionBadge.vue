<template>
  <span
    class="inline-flex shrink-0 items-stretch overflow-hidden rounded-full border text-[10px] font-medium"
    :class="meta.classes"
    :title="t(meta.labelKey)"
  >
    <span class="inline-flex items-center justify-center gap-1 px-2.5 py-0.5">
      <svg class="h-3 w-3 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
        <path stroke-linecap="round" stroke-linejoin="round" :d="meta.icon" />
      </svg>
      {{ t(meta.labelKey) }}
    </span>
    <!-- Optional second segment (e.g. the delay countdown), visually grouped
         into the same capsule like the match-type/pattern chip. -->
    <span v-if="suffix" class="inline-flex items-center border-l bg-white/70 px-2 py-0.5 font-mono">{{ suffix }}</span>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { t } from '../utils/i18n';
import type { RuleAction } from '../db/types';

// Three severity tones instead of one hue per action: allow is positive
// (green), warn/delay are cautionary (amber), and the blocking family
// (overlay/block/redirect) is red. Icons carry the within-family
// distinction. Shared visual language for rules, popup and debug.
const ACTION_META: Record<RuleAction, { labelKey: string; classes: string; icon: string }> = {
  allow: {
    labelKey: 'actionAllow',
    classes: 'border-brand-200 bg-brand-50 text-brand-700',
    icon: 'M5 13l4 4L19 7',
  },
  warn: {
    labelKey: 'actionWarn',
    classes: 'border-amber-200 bg-amber-50 text-amber-700',
    icon: 'M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z',
  },
  delay: {
    labelKey: 'actionDelay',
    classes: 'border-amber-200 bg-amber-50 text-amber-700',
    icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z',
  },
  overlay: {
    labelKey: 'actionOverlay',
    classes: 'border-red-200 bg-red-50 text-red-600',
    icon: 'M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88',
  },
  block: {
    labelKey: 'actionBlock',
    classes: 'border-red-200 bg-red-50 text-red-600',
    icon: 'M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636',
  },
  redirect: {
    labelKey: 'actionRedirect',
    classes: 'border-red-200 bg-red-50 text-red-600',
    icon: 'M9 15L3 9m0 0l6-6M3 9h12a6 6 0 010 12h-3',
  },
};

const props = defineProps<{ action: RuleAction; suffix?: string }>();
const meta = computed(() => ACTION_META[props.action]);
</script>

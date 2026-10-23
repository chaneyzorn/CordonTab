<template>
  <span v-if="!windows?.length">{{ t('ruleScheduleAllDay') }}</span>
  <span v-else class="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
    <span v-for="(w, i) in windows" :key="i" class="inline-flex items-center gap-1.5">
      <span class="inline-flex gap-0.5">
        <span
          v-for="d in 7"
          :key="d - 1"
          class="flex h-4 w-4 items-center justify-center rounded-md border text-[9px] font-semibold leading-none"
          :class="
            w.days.includes(d - 1)
              ? 'border-brand-300 bg-brand-50 text-brand-700'
              : 'border-gray-200 bg-gray-50 text-gray-300'
          "
          >{{ dayShortLabel(d - 1) }}</span
        >
      </span>
      <span class="font-mono text-[11px] tracking-tight text-gray-600">{{ w.start }}–{{ w.end }}</span>
    </span>
  </span>
</template>

<script setup lang="ts">
import { t, dayShortLabel } from '../utils/i18n';
import type { TimeWindow } from '../db/types';

// Renders schedule windows as a row of seven day markers (Sun–Sat, matching
// the RuleForm day picker order) with active days highlighted, followed by
// the time range. Used anywhere a rule or mode schedule is displayed.
defineProps<{ windows?: TimeWindow[] }>();
</script>

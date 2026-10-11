<template>
  <div>
    <div class="mb-5 inline-flex rounded-full border border-gray-200 bg-gray-100 px-1 py-1">
      <button
        v-for="r in ranges"
        :key="r"
        class="rounded-full px-4 py-1.5 text-sm font-medium transition-all duration-200"
        :class="
          range === r
            ? 'border border-brand-200 bg-white text-brand-800 shadow-sm'
            : 'text-gray-500 hover:text-gray-700'
        "
        @click="$emit('update:range', r)"
      >
        {{ t(`range${r.charAt(0).toUpperCase() + r.slice(1)}`) }}
      </button>
    </div>

    <div v-if="loading" class="py-12 text-center text-sm text-gray-400">{{ t('loading') }}</div>

    <div
      v-else-if="!stats.length"
      class="rounded-2xl border border-dashed border-gray-200 bg-gray-50/50 py-12 text-center"
    >
      <p class="text-sm text-gray-400">{{ t('noDataYet') }}</p>
    </div>

    <div v-else class="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
      <table class="min-w-full">
        <thead>
          <tr class="border-b border-gray-100 bg-gray-50/50">
            <th class="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-400">
              {{ t('labelDomain') }}
            </th>
            <th class="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wider text-gray-400">
              {{ t('labelUsed') }}
            </th>
            <th class="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wider text-gray-400">
              {{ t('labelOpenCount') }}
            </th>
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-50">
          <tr v-for="(stat, idx) in stats" :key="stat.domain" class="transition-colors hover:bg-gray-50/50">
            <td class="px-5 py-3.5">
              <div class="flex items-center gap-3">
                <span
                  class="flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-semibold"
                  :class="idx < 3 ? 'border border-brand-200 bg-brand-100 text-brand-800' : 'bg-gray-100 text-gray-500'"
                >
                  {{ idx + 1 }}
                </span>
                <LabelIcon :label="stat.domain" class="h-3.5 w-3.5 shrink-0 text-gray-400" />
                <span class="text-sm font-medium text-gray-800">{{ displayLabel(stat.domain) }}</span>
              </div>
            </td>
            <td class="px-5 py-3.5 text-right text-sm font-medium text-gray-600">
              {{ formatDuration(stat.totalSeconds) }}
            </td>
            <td class="px-5 py-3.5 text-right text-sm text-gray-500">
              {{ stat.openCount }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { StatsRange } from '../composables/useStats';
import { useLabelDisplay } from '../composables/useLabelDisplay';
import LabelIcon from './LabelIcon.vue';

const { displayLabel } = useLabelDisplay();

const props = defineProps<{
  range: StatsRange;
  loading: boolean;
  stats: { domain: string; totalSeconds: number; openCount: number }[];
  formatDuration: (s: number) => string;
}>();

const emit = defineEmits<{
  'update:range': [range: StatsRange];
}>();

const ranges: StatsRange[] = ['today', 'week', 'month'];

function t(key: string): string {
  return chrome.i18n.getMessage(key);
}
</script>

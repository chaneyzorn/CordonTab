<template>
  <div>
    <div class="mb-4 flex gap-2">
      <button
        v-for="r in ranges"
        :key="r"
        class="rounded-md px-3 py-1.5 text-sm font-medium"
        :class="range === r ? 'bg-brand-500 text-white' : 'bg-white text-gray-700 hover:bg-brand-50'"
        @click="$emit('update:range', r)"
      >
        {{ t(`range${r.charAt(0).toUpperCase() + r.slice(1)}`) }}
      </button>
    </div>

    <div v-if="loading" class="py-8 text-center text-sm text-gray-500">{{ t('loading') }}</div>

    <div v-else-if="!stats.length" class="py-8 text-center text-sm text-gray-400">
      {{ t('noDataYet') }}
    </div>

    <div v-else class="overflow-hidden rounded-lg border border-gray-200 bg-white">
      <table class="min-w-full divide-y divide-gray-200">
        <thead class="bg-gray-50">
          <tr>
            <th class="px-4 py-2 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
              {{ t('labelDomain') }}
            </th>
            <th class="px-4 py-2 text-right text-xs font-medium uppercase tracking-wider text-gray-500">
              {{ t('labelUsed') }}
            </th>
            <th class="px-4 py-2 text-right text-xs font-medium uppercase tracking-wider text-gray-500">
              {{ t('labelOpenCount') }}
            </th>
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-200">
          <tr v-for="stat in stats" :key="stat.domain">
            <td class="px-4 py-2 text-sm font-medium text-gray-900">{{ stat.domain }}</td>
            <td class="px-4 py-2 text-right text-sm text-gray-600">{{ formatDuration(stat.totalSeconds) }}</td>
            <td class="px-4 py-2 text-right text-sm text-gray-600">{{ stat.openCount }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { StatsRange } from '../composables/useStats';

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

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

    <!-- Wall-clock totals chart: hourly for today, daily for week / month -->
    <div v-if="bars.length" class="mb-5 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
      <div class="mb-5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 class="text-sm font-semibold text-gray-900">{{ t(chartTitleKey) }}</h3>
        <p class="text-xs text-gray-400">{{ t('statsDailyTotalHint') }}</p>
      </div>
      <div class="flex h-32 items-end gap-1">
        <div v-for="bar in bars" :key="bar.key" class="group relative flex h-full flex-1 flex-col justify-end">
          <div
            class="pointer-events-none absolute -top-2 left-1/2 z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-full border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 opacity-0 shadow-sm transition-opacity duration-150 group-hover:opacity-100"
          >
            {{ bar.label }} · {{ formatDuration(bar.totalSeconds) }}
          </div>
          <div
            class="mx-auto w-full max-w-10 rounded-t-md transition-colors duration-150"
            :class="
              bar.totalSeconds > 0
                ? bar.isCurrent
                  ? 'bg-amber-400 group-hover:bg-amber-500'
                  : 'bg-brand-400 group-hover:bg-brand-500'
                : 'bg-gray-200'
            "
            :style="{ height: barHeight(bar) }"
          />
        </div>
      </div>
      <div class="mt-1.5 flex gap-1">
        <span
          v-for="(bar, i) in bars"
          :key="bar.key"
          class="flex-1 text-center text-[10px]"
          :class="bar.isCurrent ? 'font-semibold text-amber-600' : 'text-gray-400'"
        >
          {{ showLabel(i) ? bar.shortLabel : '' }}
        </span>
      </div>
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
import { computed } from 'vue';
import type { StatsRange, ChartBar } from '../composables/useStats';
import { useLabelDisplay } from '../composables/useLabelDisplay';
import LabelIcon from './LabelIcon.vue';

const { displayLabel } = useLabelDisplay();

const props = defineProps<{
  range: StatsRange;
  loading: boolean;
  stats: { domain: string; totalSeconds: number; openCount: number }[];
  bars: ChartBar[];
  formatDuration: (s: number) => string;
}>();

const emit = defineEmits<{
  'update:range': [range: StatsRange];
}>();

const ranges: StatsRange[] = ['today', 'week', 'month'];

const chartTitleKey = computed(() => (props.range === 'today' ? 'statsHourlyTotalTitle' : 'statsDailyTotalTitle'));

const maxBarSeconds = computed(() => Math.max(1, ...props.bars.map((b) => b.totalSeconds)));

function barHeight(bar: ChartBar): string {
  if (bar.totalSeconds <= 0) return '2px';
  return `${Math.max(4, (bar.totalSeconds / maxBarSeconds.value) * 100)}%`;
}

function showLabel(index: number): boolean {
  if (props.bars.length <= 7) return true;
  return index % 4 === 0 || props.bars[index]?.isCurrent === true;
}

function t(key: string): string {
  return chrome.i18n.getMessage(key);
}
</script>

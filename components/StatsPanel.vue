<template>
  <div>
    <div class="mb-5 flex items-center justify-between gap-4">
      <div class="inline-flex rounded-full border border-gray-200 bg-gray-100 px-1 py-1">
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
      <!-- Window navigation as one capsule control, mirroring the range-tabs
           container: ‹ steps one window back, › one forward (disabled at the
           live window — there is no future to show). Buttons stay transparent
           and only gain the tab-selected style (white + shadow) on hover. -->
      <div class="flex items-center gap-0.5 rounded-full border border-gray-200 bg-gray-100 px-1 py-1">
        <button
          class="flex h-6 w-6 items-center justify-center rounded-full text-gray-500 transition-all duration-200 hover:bg-white hover:text-brand-700 hover:shadow-sm"
          :title="t('statsPrevWindow')"
          @click="$emit('update:offset', offset + 1)"
        >
          <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <span class="whitespace-nowrap px-1 text-center text-xs font-medium tabular-nums text-gray-600">{{
          windowLabel
        }}</span>
        <button
          class="flex h-6 w-6 items-center justify-center rounded-full text-gray-500 transition-all duration-200 hover:bg-white hover:text-brand-700 hover:shadow-sm disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-gray-500 disabled:hover:shadow-none"
          :disabled="offset === 0"
          :title="t('statsNextWindow')"
          @click="$emit('update:offset', offset - 1)"
        >
          <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>
    </div>

    <!-- Wall-clock totals chart: hourly for today, daily for week / month / quarter -->
    <div v-if="bars.length" class="mb-5 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
      <div class="mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <div class="flex items-center gap-1.5">
          <h3 class="text-sm font-semibold text-gray-900">{{ t(chartTitleKey) }}</h3>
          <!-- Measurement-caliber note behind an info icon: low-frequency
               reference text, so it lives in a hover tooltip (same pill
               style as the bar tooltips) instead of taking a text slot. -->
          <span class="group relative inline-flex cursor-default text-gray-300 transition-colors hover:text-gray-400">
            <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z"
              />
            </svg>
            <span
              class="pointer-events-none absolute left-0 top-full z-10 mt-1.5 whitespace-nowrap rounded-full border border-gray-200 bg-white px-2.5 py-1 text-xs font-normal text-gray-600 opacity-0 shadow-sm transition-opacity duration-150 group-hover:opacity-100"
            >
              {{ t('statsDailyTotalHint') }}
            </span>
          </span>
        </div>
        <!-- Legend group for the two chart elements: brand swatch for the
             bars (window total), dashed swatch for the average line — same
             visual language as the list-header legend chips. -->
        <div class="flex items-center gap-3 text-xs text-gray-400">
          <span class="inline-flex items-center gap-1.5">
            <span class="h-1.5 w-3 rounded-full bg-brand-400" />
            {{ t('statsTotal') }}
            <span class="font-medium tabular-nums text-gray-600">{{ formatDuration(totalSeconds) }}</span>
          </span>
          <span v-if="range !== 'today' && dailyAvg > 0" class="inline-flex items-center gap-1.5">
            <span class="inline-block h-0 w-4 border-t border-dashed border-gray-400" />
            {{ t('statsDailyAvg') }}
            <span class="font-medium tabular-nums text-gray-600">{{ formatDuration(Math.round(dailyAvg)) }}</span>
          </span>
        </div>
      </div>
      <div class="relative flex h-32 items-end gap-1">
        <!-- Daily-average reference line (week / month ranges only) -->
        <div
          v-if="range !== 'today' && dailyAvg > 0"
          class="pointer-events-none absolute right-0 z-10 border-t border-dashed border-gray-300"
          :style="{ bottom: avgLineBottom, left: avgLineLeft }"
        />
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
          class="flex-1 whitespace-nowrap text-center text-[10px]"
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
      <!-- Header: domain | bar legend | numbers -->
      <div class="flex items-center gap-4 border-b border-gray-100 bg-gray-50/50 px-5 py-3">
        <div class="w-56 shrink-0 text-xs font-semibold uppercase tracking-wider text-gray-400">
          {{ t('labelDomain') }}
        </div>
        <div class="flex flex-1 items-center gap-4 text-xs text-gray-400">
          <span class="inline-flex items-center gap-1.5">
            <span class="h-1.5 w-3 rounded-full bg-brand-400" />
            {{ t('labelUsed') }}
          </span>
          <span class="inline-flex items-center gap-1.5">
            <span class="h-1 w-3 rounded-full bg-brand-200" />
            {{ t('labelOpenCount') }}
          </span>
        </div>
        <div class="w-24 shrink-0 text-right text-xs font-semibold uppercase tracking-wider text-gray-400">
          {{ t('labelUsed') }}
        </div>
        <div class="w-14 shrink-0 text-right text-xs font-semibold uppercase tracking-wider text-gray-400">
          {{ t('labelOpenCount') }}
        </div>
      </div>
      <!-- Rows: icon+domain | bars | duration+count -->
      <div class="divide-y divide-gray-50">
        <div
          v-for="(stat, idx) in stats"
          :key="stat.domain"
          class="group flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-gray-50/50"
        >
          <div class="flex w-56 min-w-0 shrink-0 items-center gap-3">
            <span
              class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold"
              :class="idx < 3 ? 'border border-brand-200 bg-brand-100 text-brand-800' : 'bg-gray-100 text-gray-500'"
            >
              {{ idx + 1 }}
            </span>
            <LabelIcon :label="stat.domain" class="h-3.5 w-3.5 shrink-0 text-gray-400" />
            <span class="truncate text-sm font-medium text-gray-800" :title="displayLabel(stat.domain)">
              {{ displayLabel(stat.domain) }}
            </span>
          </div>
          <div class="flex-1 space-y-1">
            <div class="h-1.5 w-full overflow-hidden rounded-full bg-gray-100">
              <div
                class="h-full rounded-full bg-brand-400 transition-all duration-300 group-hover:bg-brand-500"
                :style="{ width: barWidth(stat.totalSeconds, maxUsedSeconds) }"
              />
            </div>
            <div class="h-1 w-full overflow-hidden rounded-full bg-gray-100">
              <div
                class="h-full rounded-full bg-brand-200 transition-all duration-300"
                :style="{ width: barWidth(stat.openCount, maxOpenCount) }"
              />
            </div>
          </div>
          <div class="w-24 shrink-0 text-right text-sm font-medium text-gray-600">
            {{ formatDuration(stat.totalSeconds) }}
          </div>
          <div class="w-14 shrink-0 text-right text-sm text-gray-500">
            {{ stat.openCount }}
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { StatsRange, ChartBar } from '../composables/useStats';
import { useLabelDisplay } from '../composables/useLabelDisplay';
import { t } from '../utils/i18n';
import LabelIcon from './LabelIcon.vue';

const { displayLabel } = useLabelDisplay();

const props = defineProps<{
  range: StatsRange;
  offset: number;
  windowLabel: string;
  loading: boolean;
  stats: { domain: string; totalSeconds: number; openCount: number }[];
  bars: ChartBar[];
  dailyAvg: number;
  // Date (YYYY-MM-DD) of the first real record in the window, null when the
  // window has no data; the average line starts at this bar, not the edge.
  dailyAvgFrom: string | null;
  formatDuration: (s: number) => string;
}>();

const emit = defineEmits<{
  'update:range': [range: StatsRange];
  'update:offset': [offset: number];
}>();

const ranges: StatsRange[] = ['today', 'week', 'month', 'quarter'];

const chartTitleKey = computed(() => (props.range === 'today' ? 'statsHourlyTotalTitle' : 'statsDailyTotalTitle'));

const maxBarSeconds = computed(() => Math.max(1, ...props.bars.map((b) => b.totalSeconds)));

// Range summary: total over the displayed window. The daily average for
// week / month comes from useStats, which knows the real data span.
const totalSeconds = computed(() => props.bars.reduce((sum, b) => sum + b.totalSeconds, 0));
const avgLineBottom = computed(() => `${Math.min(100, (props.dailyAvg / maxBarSeconds.value) * 100)}%`);
// Left edge of the average line: aligned with the first bar that has a real
// record, so the line spans exactly the days it averages over.
const avgLineLeft = computed(() => {
  if (!props.dailyAvgFrom || props.bars.length === 0) return '0%';
  const idx = props.bars.findIndex((b) => b.key >= props.dailyAvgFrom!);
  return `${(Math.max(0, idx) / props.bars.length) * 100}%`;
});

const maxUsedSeconds = computed(() => Math.max(1, ...props.stats.map((s) => s.totalSeconds)));
const maxOpenCount = computed(() => Math.max(1, ...props.stats.map((s) => s.openCount)));

// Linear share of the leading row, with a floor so small entries stay visible.
function barWidth(value: number, max: number): string {
  if (value <= 0) return '0%';
  return `${Math.max(3, (value / max) * 100)}%`;
}

function barHeight(bar: ChartBar): string {
  if (bar.totalSeconds <= 0) return '2px';
  return `${Math.max(4, (bar.totalSeconds / maxBarSeconds.value) * 100)}%`;
}

function showLabel(index: number): boolean {
  if (props.bars.length <= 7) return true;
  const step = props.bars.length > 30 ? 10 : 4;
  return index % step === 0 || props.bars[index]?.isCurrent === true;
}
</script>

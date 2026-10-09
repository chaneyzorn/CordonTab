<template>
  <form
    class="space-y-5 rounded-2xl border p-6 transition-all"
    :class="inline ? 'border-gray-200 bg-gray-50/50' : 'border-gray-100 bg-white shadow-sm'"
    @submit.prevent="submit"
  >
    <!-- Name + Enabled -->
    <div class="field-row items-center">
      <label class="field-label">{{ t('ruleName') }}</label>
      <div class="field-control flex flex-col gap-3 md:flex-row md:items-center">
        <input
          v-model="form.name"
          type="text"
          required
          class="flex-1 rounded-xl border border-gray-200 bg-gray-50/50 px-4 py-2.5 text-sm text-gray-900 outline-none transition-all duration-200 placeholder:text-gray-400 focus:border-brand-300 focus:bg-white focus:ring-4 focus:ring-brand-500/10"
          :placeholder="t('ruleName')"
        />
        <div class="flex shrink-0 items-center gap-2">
          <span class="text-sm font-medium text-gray-700">{{ t('ruleEnabled') }}</span>
          <button
            type="button"
            class="relative inline-flex h-7 w-12 items-center rounded-full transition-colors duration-200"
            :class="form.enabled ? 'bg-brand-400' : 'bg-gray-200'"
            @click="form.enabled = !form.enabled"
          >
            <span
              class="inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform duration-200"
              :class="form.enabled ? 'translate-x-6' : 'translate-x-1'"
            />
          </button>
        </div>
      </div>
    </div>

    <!-- Action & Limit -->
    <div class="grid grid-cols-1 gap-5 md:grid-cols-2">
      <!-- Action -->
      <div class="field-col">
        <label class="field-label">{{ t('ruleAction') }}</label>
        <div class="field-control">
          <div class="flex items-center justify-between rounded-full border border-gray-200 bg-gray-100 px-1 py-1">
            <button
              v-for="opt in actionOptions"
              :key="opt.value"
              type="button"
              class="flex-1 rounded-full px-3 py-2 text-sm font-medium transition-all duration-200"
              :class="form.action === opt.value ? 'border border-brand-200 bg-white text-brand-800 shadow-sm' : 'text-gray-500 hover:text-gray-700'"
              @click="form.action = opt.value"
            >
              {{ t(opt.label) }}
            </button>
          </div>
        </div>
      </div>

      <!-- Limit -->
      <div class="field-col">
        <label class="field-label">{{ t('ruleLimit') }}</label>
        <div class="field-control">
          <div class="pt-0.5">
            <div class="mb-1.5 flex items-center justify-between">
              <span class="text-xs text-gray-400">0 – 180 {{ t('minutesShort') }}</span>
              <span class="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">{{ limitLabel }}</span>
            </div>
            <input
              v-model.number="limitMinutes"
              type="range"
              min="0"
              max="180"
              step="5"
              class="range-brand h-2 w-full cursor-pointer rounded-full bg-gray-100"
            />
            <div class="mt-1 flex justify-between text-[10px] font-medium text-gray-400">
              <span>0</span>
              <span>30</span>
              <span>60</span>
              <span>90</span>
              <span>120</span>
              <span>180</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Match type -->
      <div class="field-col">
        <label class="field-label">{{ t('matchType') }}</label>
        <div class="field-control">
          <div class="flex items-center justify-between rounded-full border border-gray-200 bg-gray-100 px-1 py-1">
            <button
              v-for="opt in matchTypeOptions"
              :key="opt.value"
              type="button"
              class="flex-1 rounded-full px-3 py-2 text-sm font-medium transition-all duration-200"
              :class="form.matchType === opt.value ? 'border border-brand-200 bg-white text-brand-800 shadow-sm' : 'text-gray-500 hover:text-gray-700'"
              @click="form.matchType = opt.value"
            >
              {{ t(opt.label) }}
            </button>
          </div>
        </div>
      </div>

      <!-- Pattern -->
      <div class="field-col">
        <label class="field-label">{{ t('rulePattern') }}</label>
        <div class="field-control">
          <input
            v-model="form.pattern"
            type="text"
            required
            class="w-full rounded-xl border border-gray-200 bg-gray-50/50 px-4 py-2.5 text-sm text-gray-900 outline-none transition-all duration-200 placeholder:text-gray-400 focus:border-brand-300 focus:bg-white focus:ring-4 focus:ring-brand-500/10"
            :placeholder="form.matchType === 'domain' ? 'youtube.com' : '*://*.example.com/*'"
          />
          <p class="mt-1.5 text-xs text-gray-500">{{ patternHint }}</p>
        </div>
      </div>
    </div>

    <!-- Schedule -->
    <div class="field-row items-start">
      <label class="field-label">{{ t('ruleSchedule') }}</label>
      <div class="field-control space-y-2">
        <p v-if="!form.schedule?.length" class="text-xs text-gray-400">{{ t('ruleScheduleHint') }}</p>
        <div
          v-for="(window, idx) in form.schedule"
          :key="idx"
          class="flex flex-wrap items-center gap-2 rounded-xl border border-gray-200 bg-white p-2"
        >
          <div class="flex gap-1">
            <button
              v-for="day in 7"
              :key="day - 1"
              type="button"
              class="h-8 w-8 rounded-lg text-xs font-medium transition-colors"
              :class="window.days.includes(day - 1) ? 'bg-brand-400 text-white shadow-sm shadow-brand-400/20' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'"
              @click="toggleDay(window, day - 1)"
            >
              {{ dayLabel(day - 1) }}
            </button>
          </div>
          <div class="flex items-center gap-1.5">
            <span class="text-xs text-gray-400">{{ t('scheduleFrom') }}</span>
            <input
              v-model="window.start"
              type="time"
              class="rounded-lg border border-gray-200 bg-gray-50/50 px-2 py-1.5 text-sm outline-none transition-all focus:border-brand-300 focus:bg-white focus:ring-2 focus:ring-brand-500/10"
            />
          </div>
          <div class="flex items-center gap-1.5">
            <span class="text-xs text-gray-400">{{ t('scheduleTo') }}</span>
            <input
              v-model="window.end"
              type="time"
              class="rounded-lg border border-gray-200 bg-gray-50/50 px-2 py-1.5 text-sm outline-none transition-all focus:border-brand-300 focus:bg-white focus:ring-2 focus:ring-brand-500/10"
            />
          </div>
          <button
            type="button"
            class="ml-auto rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-500"
            @click="removeWindow(idx)"
          >
            <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <button
          type="button"
          class="inline-flex items-center gap-1 text-sm font-medium text-brand-600 transition-colors hover:text-brand-700"
          @click="addWindow"
        >
          <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          {{ t('addSchedule') }}
        </button>
      </div>
    </div>

    <!-- Actions -->
    <div class="flex justify-end gap-3 border-t border-gray-100 pt-4">
      <button
        type="button"
        class="rounded-full border border-gray-200 bg-white px-5 py-2.5 text-sm font-medium text-gray-600 shadow-sm transition-all duration-200 hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700 hover:shadow"
        @click="$emit('cancel')"
      >
        {{ t('cancel') }}
      </button>
      <button
        type="submit"
        class="rounded-full bg-brand-400 px-5 py-2.5 text-sm font-medium text-white shadow-sm shadow-brand-400/20 transition-all duration-200 hover:bg-brand-500 hover:shadow-md hover:shadow-brand-500/25"
      >
        {{ t('save') }}
      </button>
    </div>
  </form>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import type { Rule, TimeWindow } from '../db/types';

const props = defineProps<{
  rule?: Rule;
  inline?: boolean;
}>();

const emit = defineEmits<{
  save: [rule: Rule];
  cancel: [];
}>();

const form = ref<Rule>({
  id: props.rule?.id || crypto.randomUUID(),
  name: props.rule?.name || '',
  enabled: props.rule?.enabled ?? true,
  matchType: props.rule?.matchType || 'domain',
  pattern: props.rule?.pattern || '',
  action: props.rule?.action || 'block',
  dailyLimitSeconds: props.rule?.dailyLimitSeconds,
  schedule: props.rule?.schedule ? [...props.rule.schedule] : [],
});

const limitMinutes = computed({
  get: () => (form.value.dailyLimitSeconds ? Math.round(form.value.dailyLimitSeconds / 60) : 0),
  set: (v: number) => {
    form.value.dailyLimitSeconds = v > 0 ? v * 60 : undefined;
  },
});

const limitLabel = computed(() =>
  limitMinutes.value > 0 ? `${limitMinutes.value}${t('minutesShort')}` : t('ruleNoLimit'),
);

const patternHint = computed(() => {
  const map: Record<string, string> = {
    domain: 'patternHintDomain',
    glob: 'patternHintGlob',
    regex: 'patternHintRegex',
  };
  return t(map[form.value.matchType] || 'patternHintDomain');
});

const actionOptions = [
  { value: 'block', label: 'actionBlock' },
  { value: 'warn', label: 'actionWarn' },
] as const;

const matchTypeOptions = [
  { value: 'domain', label: 'matchDomain' },
  { value: 'glob', label: 'matchGlob' },
  { value: 'regex', label: 'matchRegex' },
] as const;

const dayKeys = ['daySunShort', 'dayMonShort', 'dayTueShort', 'dayWedShort', 'dayThuShort', 'dayFriShort', 'daySatShort'];

function t(key: string): string {
  return chrome.i18n.getMessage(key);
}

function dayLabel(day: number): string {
  return t(dayKeys[day]);
}

function toggleDay(window: TimeWindow, day: number) {
  const idx = window.days.indexOf(day);
  if (idx >= 0) window.days.splice(idx, 1);
  else window.days.push(day);
}

function addWindow() {
  form.value.schedule = form.value.schedule || [];
  form.value.schedule.push({ days: [1, 2, 3, 4, 5], start: '09:00', end: '18:00' });
}

function removeWindow(idx: number) {
  form.value.schedule?.splice(idx, 1);
}

function submit() {
  emit('save', { ...form.value });
}
</script>

<style scoped>
.field-row {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
@media (min-width: 640px) {
  .field-row {
    flex-direction: row;
    gap: 1rem;
  }
}
.field-col {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
@media (min-width: 768px) {
  .field-col {
    flex-direction: row;
    gap: 1rem;
    align-items: center;
  }
}
.field-label {
  width: 5rem;
  flex-shrink: 0;
  font-size: 0.875rem;
  font-weight: 500;
  color: #374151;
  text-align: left;
  line-height: 1.25rem;
}
@media (min-width: 640px) {
  .field-label {
    text-align: right;
  }
}
.field-control {
  flex: 1 1 0%;
  min-width: 0;
}
.range-brand {
  -webkit-appearance: none;
  appearance: none;
}
.range-brand::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 1rem;
  height: 1rem;
  margin-top: -0.25rem;
  border-radius: 9999px;
  background-color: #7bbd8d;
  border: 2px solid #fff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12);
  cursor: pointer;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}
.range-brand::-webkit-slider-thumb:hover {
  transform: scale(1.1);
  box-shadow: 0 2px 6px rgba(123, 189, 141, 0.35);
}
.range-brand::-webkit-slider-runnable-track {
  height: 0.5rem;
  border-radius: 9999px;
  background-color: #f3f4f6;
}
.range-brand::-moz-range-thumb {
  width: 1rem;
  height: 1rem;
  border-radius: 9999px;
  background-color: #7bbd8d;
  border: 2px solid #fff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12);
  cursor: pointer;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}
.range-brand::-moz-range-thumb:hover {
  transform: scale(1.1);
  box-shadow: 0 2px 6px rgba(123, 189, 141, 0.35);
}
.range-brand::-moz-range-track {
  height: 0.5rem;
  border-radius: 9999px;
  background-color: #f3f4f6;
}
</style>

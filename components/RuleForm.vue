<template>
  <form
    class="rounded-2xl border transition-all"
    :class="inline ? 'space-y-4 border-gray-200 bg-gray-50/50 p-5' : 'space-y-5 border-gray-100 bg-white p-6 shadow-sm'"
    @submit.prevent="submit"
  >
    <!-- Name -->
    <div class="field-row items-center">
      <label class="field-label">{{ t('ruleName') }}</label>
      <div class="field-control">
        <input v-model="form.name" type="text" required class="input-base w-full" :placeholder="t('ruleName')" />
      </div>
    </div>

    <!-- Limit -->
    <div class="field-row items-start">
      <label class="field-label">{{ t('ruleLimit') }}</label>
      <div class="field-control space-y-2">
        <div class="flex items-center justify-between rounded-full border border-gray-200 bg-gray-100 px-1 py-1">
          <button
            v-for="opt in limitModeOptions"
            :key="opt.value"
            type="button"
            class="flex-1 rounded-full px-2.5 py-1.5 text-xs font-medium transition-all duration-200"
            :class="
              limitMode === opt.value
                ? 'border border-brand-200 bg-white text-brand-800 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            "
            @click="limitMode = opt.value"
          >
            {{ t(opt.label) }}
          </button>
        </div>
        <div v-if="limitMode === 'limited'">
          <div class="mb-1 flex items-center justify-between">
            <span class="text-xs text-gray-400">5 – 180 {{ t('minutesShort') }}</span>
            <span class="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">{{
              limitLabel
            }}</span>
          </div>
          <input
            v-model.number="limitMinutes"
            type="range"
            min="5"
            max="180"
            step="5"
            class="range-brand h-2 w-full cursor-pointer rounded-full bg-gray-100"
          />
          <div class="mt-1 flex justify-between text-[10px] font-medium text-gray-400">
            <span>5</span>
            <span>30</span>
            <span>60</span>
            <span>90</span>
            <span>120</span>
            <span>180</span>
          </div>
        </div>
        <p v-else class="text-xs text-gray-400">
          {{ t(actionGroup === 'allow' ? 'limitAlwaysAllowHint' : 'limitAlwaysHint') }}
        </p>
      </div>
    </div>

    <!-- Match type -->
    <div class="field-row items-center">
      <label class="field-label">{{ t('matchType') }}</label>
      <div class="field-control">
        <div class="flex items-center justify-between rounded-full border border-gray-200 bg-gray-100 px-1 py-1">
          <button
            v-for="opt in matchTypeOptions"
            :key="opt.value"
            type="button"
            class="flex-1 rounded-full px-2.5 py-1.5 text-xs font-medium transition-all duration-200"
            :class="
              form.matchType === opt.value
                ? 'border border-brand-200 bg-white text-brand-800 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            "
            @click="form.matchType = opt.value"
          >
            {{ t(opt.label) }}
          </button>
        </div>
      </div>
    </div>

    <!-- Pattern -->
    <div class="field-row items-start">
      <label class="field-label">{{ t('rulePattern') }}</label>
      <div class="field-control">
        <input
          v-model="form.pattern"
          type="text"
          required
          class="input-base w-full"
          :placeholder="form.matchType === 'domain' ? 'youtube.com' : '*://*.example.com/*'"
        />
        <p class="mt-1 text-xs text-gray-400">{{ patternHint }}</p>
      </div>
    </div>

    <!-- Action (intervention rules only; allow rules have a fixed action) -->
    <div v-if="actionGroup === 'block'" class="field-row items-start">
      <label class="field-label">{{ t('ruleAction') }}</label>
      <div class="field-control space-y-2">
        <div class="flex items-center justify-between rounded-full border border-gray-200 bg-gray-100 px-1 py-1">
          <button
            v-for="opt in actionOptions"
            :key="opt.value"
            type="button"
            class="flex-1 rounded-full px-2 py-1.5 text-xs font-medium transition-all duration-200"
            :class="
              form.action === opt.value
                ? 'border border-brand-200 bg-white text-brand-800 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            "
            @click="form.action = opt.value"
          >
            {{ t(opt.label) }}
          </button>
        </div>

        <div v-if="form.action === 'delay'" class="rounded-xl border border-gray-200 bg-white p-3">
          <div class="mb-1 flex items-center justify-between">
            <span class="text-xs text-gray-400">5 – 60 {{ t('secondsShort') }}</span>
            <span class="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700"
              >{{ form.delaySeconds }}{{ t('secondsShort') }}</span
            >
          </div>
          <input
            v-model.number="form.delaySeconds"
            type="range"
            min="5"
            max="60"
            step="5"
            class="range-brand h-2 w-full cursor-pointer rounded-full bg-gray-100"
          />
        </div>

        <div v-else-if="form.action === 'redirect'">
          <input v-model="form.redirectUrl" type="url" class="input-base w-full" placeholder="https://example.com" />
          <p class="mt-1 text-xs text-gray-400">{{ t('redirectUrlHint') }}</p>
        </div>

        <label
          v-else-if="form.action === 'overlay' || form.action === 'block'"
          class="flex cursor-pointer items-center justify-between rounded-xl border border-gray-200 bg-white px-3 py-2"
        >
          <span class="text-xs font-medium text-gray-600">{{ t('ruleAllowOverride') }}</span>
          <button
            type="button"
            class="relative inline-flex h-6 w-10 items-center rounded-full transition-colors duration-200"
            :class="form.allowOverride ? 'bg-brand-400' : 'bg-gray-200'"
            @click.prevent="form.allowOverride = !form.allowOverride"
          >
            <span
              class="inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform duration-200"
              :class="form.allowOverride ? 'translate-x-5' : 'translate-x-1'"
            />
          </button>
        </label>
      </div>
    </div>

    <!-- Schedule -->
    <div class="field-row items-start">
      <label class="field-label">{{ t('ruleSchedule') }}</label>
      <div class="field-control space-y-2">
        <p v-if="!form.schedule?.length" class="text-xs text-gray-400">
          {{ t('ruleScheduleHint') }}
        </p>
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
              class="h-7 w-7 rounded-full text-[10px] font-medium transition-all duration-200"
              :class="
                window.days.includes(day - 1)
                  ? 'border border-brand-400 bg-brand-400 text-white shadow-sm shadow-brand-400/20'
                  : 'border border-gray-200 bg-white text-gray-500 hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700'
              "
              @click="toggleDay(window, day - 1)"
            >
              {{ dayLabel(day - 1) }}
            </button>
          </div>
          <div class="flex items-center gap-2">
            <div
              class="flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-2.5 py-1.5 transition-all focus-within:border-brand-300 focus-within:ring-2 focus-within:ring-brand-500/10"
            >
              <svg
                class="h-3.5 w-3.5 text-gray-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                stroke-width="2"
              >
                <circle cx="12" cy="12" r="9" />
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 7v5l3 2" />
              </svg>
              <span class="text-[10px] font-medium text-gray-400">{{ t('scheduleFrom') }}</span>
              <select
                :value="getHour(window.start)"
                class="time-select"
                @change="onTimePartChange(window, 'start', 'hour', $event)"
              >
                <option v-for="h in hours" :key="h" :value="h">{{ h }}</option>
              </select>
              <span class="text-gray-300">:</span>
              <select
                :value="getMinute(window.start)"
                class="time-select"
                @change="onTimePartChange(window, 'start', 'minute', $event)"
              >
                <option v-for="m in minutes" :key="m" :value="m">{{ m }}</option>
              </select>
            </div>
            <span class="text-gray-300">→</span>
            <div
              class="flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-2.5 py-1.5 transition-all focus-within:border-brand-300 focus-within:ring-2 focus-within:ring-brand-500/10"
            >
              <svg
                class="h-3.5 w-3.5 text-gray-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                stroke-width="2"
              >
                <circle cx="12" cy="12" r="9" />
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 7v5l3 2" />
              </svg>
              <span class="text-[10px] font-medium text-gray-400">{{ t('scheduleTo') }}</span>
              <select
                :value="getHour(window.end)"
                class="time-select"
                @change="onTimePartChange(window, 'end', 'hour', $event)"
              >
                <option v-for="h in hours" :key="h" :value="h">{{ h }}</option>
              </select>
              <span class="text-gray-300">:</span>
              <select
                :value="getMinute(window.end)"
                class="time-select"
                @change="onTimePartChange(window, 'end', 'minute', $event)"
              >
                <option v-for="m in minutes" :key="m" :value="m">{{ m }}</option>
              </select>
            </div>
          </div>
          <button
            type="button"
            class="ml-auto rounded-lg p-1 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-500"
            @click="removeWindow(idx)"
          >
            <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <button
          type="button"
          class="inline-flex items-center gap-1 text-xs font-medium text-brand-600 transition-colors hover:text-brand-700"
          @click="addWindow"
        >
          <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          {{ t('addSchedule') }}
        </button>
      </div>
    </div>

    <!-- Actions -->
    <div class="flex items-center justify-between gap-3 border-t border-gray-100 pt-3">
      <div class="flex items-center gap-2">
        <span class="text-xs font-medium text-gray-600">{{ t('ruleEnabled') }}</span>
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
      <div class="flex gap-2">
        <button
          type="button"
          class="rounded-full border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-600 shadow-sm transition-all duration-200 hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700 hover:shadow"
          @click="$emit('cancel')"
        >
          {{ t('cancel') }}
        </button>
        <button
          type="submit"
          class="rounded-full bg-brand-400 px-4 py-2 text-sm font-medium text-white shadow-sm shadow-brand-400/20 transition-all duration-200 hover:bg-brand-500 hover:shadow-md hover:shadow-brand-500/25"
        >
          {{ t('save') }}
        </button>
      </div>
    </div>
  </form>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import type { Rule, TimeWindow } from '../db/types';
import { displayName } from '../utils/i18n';

const props = defineProps<{
  rule?: Rule;
  modeId?: string;
  actionGroup?: 'block' | 'allow';
  inline?: boolean;
}>();

const actionGroup = props.actionGroup ?? 'block';

const emit = defineEmits<{
  save: [rule: Rule];
  cancel: [];
}>();

// Preset rules store an i18n key as their name; edit the resolved text but
// keep the key untouched unless the user actually changes it.
const originalName = props.rule?.name || '';

const form = ref<Rule>({
  id: props.rule?.id || crypto.randomUUID(),
  modeId: props.rule?.modeId || props.modeId || '',
  name: displayName(originalName),
  enabled: props.rule?.enabled ?? true,
  matchType: props.rule?.matchType || 'domain',
  pattern: props.rule?.pattern || '',
  action: props.rule?.action || (actionGroup === 'allow' ? 'allow' : 'overlay'),
  dailyLimitSeconds: props.rule?.dailyLimitSeconds,
  schedule: props.rule?.schedule ? [...props.rule.schedule] : [],
  redirectUrl: props.rule?.redirectUrl,
  delaySeconds: props.rule?.delaySeconds ?? 10,
  allowOverride: props.rule?.allowOverride ?? true,
});

const limitModeOptions = computed(() =>
  actionGroup === 'allow'
    ? ([
        { value: 'always', label: 'limitAlwaysAllow' },
        { value: 'limited', label: 'limitTimedAllow' },
      ] as const)
    : ([
        { value: 'always', label: 'limitAlwaysBlock' },
        { value: 'limited', label: 'limitTimedAllow' },
      ] as const),
);

const limitMode = computed<'always' | 'limited'>({
  get: () => (form.value.dailyLimitSeconds ? 'limited' : 'always'),
  set: (v) => {
    if (v === 'always') {
      form.value.dailyLimitSeconds = undefined;
    } else if (!form.value.dailyLimitSeconds) {
      form.value.dailyLimitSeconds = 30 * 60;
    }
  },
});

const limitMinutes = computed({
  get: () => (form.value.dailyLimitSeconds ? Math.round(form.value.dailyLimitSeconds / 60) : 30),
  set: (v: number) => {
    form.value.dailyLimitSeconds = v * 60;
  },
});

const limitLabel = computed(() => `${limitMinutes.value}${t('minutesShort')}`);

const patternHint = computed(() => {
  const map: Record<string, string> = {
    domain: 'patternHintDomain',
    glob: 'patternHintGlob',
    regex: 'patternHintRegex',
  };
  return t(map[form.value.matchType] || 'patternHintDomain');
});

const matchTypeOptions = [
  { value: 'domain', label: 'matchDomain' },
  { value: 'glob', label: 'matchGlob' },
  { value: 'regex', label: 'matchRegex' },
] as const;

const actionOptions = [
  { value: 'warn', label: 'actionWarn' },
  { value: 'delay', label: 'actionDelay' },
  { value: 'overlay', label: 'actionOverlay' },
  { value: 'block', label: 'actionBlock' },
  { value: 'redirect', label: 'actionRedirect' },
] as const;

const dayKeys = [
  'daySunShort',
  'dayMonShort',
  'dayTueShort',
  'dayWedShort',
  'dayThuShort',
  'dayFriShort',
  'daySatShort',
];

const hours = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const minutes = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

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

function getHour(time: string): string {
  return time?.split(':')[0] || '09';
}

function getMinute(time: string): string {
  return time?.split(':')[1] || '00';
}

function onTimePartChange(window: TimeWindow, key: 'start' | 'end', part: 'hour' | 'minute', event: Event) {
  const value = (event.target as HTMLSelectElement).value;
  window[key] = part === 'hour' ? `${value}:${getMinute(window[key])}` : `${getHour(window[key])}:${value}`;
}

function addWindow() {
  form.value.schedule = form.value.schedule || [];
  form.value.schedule.push({ days: [1, 2, 3, 4, 5], start: '09:00', end: '18:00' });
}

function removeWindow(idx: number) {
  form.value.schedule?.splice(idx, 1);
}

function submit() {
  const rule = JSON.parse(JSON.stringify(form.value)) as Rule;
  if (originalName && rule.name === displayName(originalName)) {
    rule.name = originalName;
  }
  // Drop fields that only apply to other actions.
  if (rule.action !== 'redirect') delete rule.redirectUrl;
  if (rule.action !== 'delay') delete rule.delaySeconds;
  if (rule.action !== 'overlay' && rule.action !== 'block') delete rule.allowOverride;
  emit('save', rule);
}
</script>

<style scoped>
.field-row {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}
@media (min-width: 640px) {
  .field-row {
    flex-direction: row;
    gap: 0.75rem;
  }
}
.field-label {
  width: 4.5rem;
  flex-shrink: 0;
  font-size: 0.75rem;
  font-weight: 500;
  color: #4b5563;
  text-align: left;
  line-height: 1.25rem;
  padding-top: 0.125rem;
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
.input-base {
  border-radius: 0.75rem;
  border: 1px solid #e5e7eb;
  background-color: #fff;
  padding: 0.5rem 0.75rem;
  font-size: 0.875rem;
  color: #111827;
  outline: none;
  transition: all 0.2s;
}
.input-base::placeholder {
  color: #9ca3af;
}
.input-base:focus {
  border-color: #8ec9a2;
  background-color: #fff;
  box-shadow: 0 0 0 2px rgba(103, 178, 121, 0.1);
}
.time-select {
  border: 0;
  background-color: transparent;
  font-size: 0.75rem;
  font-weight: 500;
  color: #111827;
  outline: none;
  cursor: pointer;
  padding: 0.125rem 0.25rem;
  -webkit-appearance: none;
  appearance: none;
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
  transition:
    transform 0.15s ease,
    box-shadow 0.15s ease;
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
  transition:
    transform 0.15s ease,
    box-shadow 0.15s ease;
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

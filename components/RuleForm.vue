<template>
  <form class="space-y-5 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm" @submit.prevent="submit">
    <div>
      <label class="mb-1.5 block text-sm font-medium text-gray-700">{{ t('ruleName') }}</label>
      <input
        v-model="form.name"
        type="text"
        required
        class="w-full rounded-xl border border-gray-200 bg-gray-50/50 px-4 py-2.5 text-sm text-gray-900 outline-none transition-all duration-200 placeholder:text-gray-400 focus:border-brand-300 focus:bg-white focus:ring-4 focus:ring-brand-500/10"
        :placeholder="t('ruleName')"
      />
    </div>

    <div class="grid grid-cols-2 gap-4">
      <div>
        <label class="mb-1.5 block text-sm font-medium text-gray-700">{{ t('ruleAction') }}</label>
        <select
          v-model="form.action"
          class="w-full rounded-xl border border-gray-200 bg-gray-50/50 px-4 py-2.5 text-sm text-gray-900 outline-none transition-all duration-200 focus:border-brand-300 focus:bg-white focus:ring-4 focus:ring-brand-500/10"
        >
          <option value="block">Block</option>
          <option value="warn">Warn</option>
        </select>
      </div>
      <div>
        <label class="mb-1.5 block text-sm font-medium text-gray-700">{{ t('ruleLimit') }}</label>
        <input
          v-model.number="limitMinutes"
          type="number"
          min="0"
          class="w-full rounded-xl border border-gray-200 bg-gray-50/50 px-4 py-2.5 text-sm text-gray-900 outline-none transition-all duration-200 placeholder:text-gray-400 focus:border-brand-300 focus:bg-white focus:ring-4 focus:ring-brand-500/10"
        />
      </div>
    </div>

    <div class="grid grid-cols-2 gap-4">
      <div>
        <label class="mb-1.5 block text-sm font-medium text-gray-700">{{ t('matchType') }}</label>
        <select
          v-model="form.matchType"
          class="w-full rounded-xl border border-gray-200 bg-gray-50/50 px-4 py-2.5 text-sm text-gray-900 outline-none transition-all duration-200 focus:border-brand-300 focus:bg-white focus:ring-4 focus:ring-brand-500/10"
        >
          <option value="domain">Domain</option>
          <option value="glob">Glob</option>
          <option value="regex">Regex</option>
        </select>
      </div>
      <div>
        <label class="mb-1.5 block text-sm font-medium text-gray-700">{{ t('rulePattern') }}</label>
        <input
          v-model="form.pattern"
          type="text"
          required
          class="w-full rounded-xl border border-gray-200 bg-gray-50/50 px-4 py-2.5 text-sm text-gray-900 outline-none transition-all duration-200 placeholder:text-gray-400 focus:border-brand-300 focus:bg-white focus:ring-4 focus:ring-brand-500/10"
          :placeholder="form.matchType === 'domain' ? 'youtube.com' : '*://*.example.com/*'"
        />
      </div>
    </div>

    <div>
      <label class="mb-2 block text-sm font-medium text-gray-700">{{ t('ruleSchedule') }}</label>
      <div v-for="(window, idx) in form.schedule" :key="idx" class="mb-2 flex flex-wrap items-center gap-2 rounded-xl border border-gray-100 bg-gray-50/50 p-2">
        <div class="flex gap-1">
          <button
            v-for="day in 7"
            :key="day - 1"
            type="button"
            class="h-8 w-8 rounded-lg text-xs font-medium transition-colors"
            :class="window.days.includes(day - 1) ? 'bg-brand-400 text-white shadow-sm' : 'bg-white text-gray-500 hover:bg-gray-100'"
            @click="toggleDay(window, day - 1)"
          >
            {{ dayLabel(day - 1) }}
          </button>
        </div>
        <input
          v-model="window.start"
          type="time"
          class="rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-sm outline-none focus:border-brand-300"
        />
        <span class="text-gray-300">-</span>
        <input
          v-model="window.end"
          type="time"
          class="rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-sm outline-none focus:border-brand-300"
        />
        <button type="button" class="ml-auto rounded-lg p-1 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-500" @click="removeWindow(idx)">
          <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
      <button type="button" class="inline-flex items-center gap-1 text-sm font-medium text-brand-600 transition-colors hover:text-brand-700" @click="addWindow">
        <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
          <path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4" />
        </svg>
        {{ t('addSchedule') }}
      </button>
    </div>

    <div class="flex gap-3 pt-2">
      <button
        type="submit"
        class="rounded-full bg-brand-400 px-5 py-2.5 text-sm font-medium text-white shadow-sm shadow-brand-400/20 transition-all duration-200 hover:bg-brand-500 hover:shadow-md hover:shadow-brand-500/25"
      >
        {{ t('save') }}
      </button>
      <button
        type="button"
        class="rounded-full border border-gray-200 bg-white px-5 py-2.5 text-sm font-medium text-gray-600 shadow-sm transition-all duration-200 hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700 hover:shadow"
        @click="$emit('cancel')"
      >
        {{ t('cancel') }}
      </button>
    </div>
  </form>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import type { Rule, TimeWindow } from '../db/types';

const props = defineProps<{
  rule?: Rule;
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

function t(key: string): string {
  return chrome.i18n.getMessage(key);
}

const dayLabels = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
function dayLabel(day: number): string {
  return dayLabels[day];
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

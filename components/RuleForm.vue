<template>
  <form class="space-y-4 rounded-lg border border-gray-200 bg-white p-4" @submit.prevent="submit">
    <div>
      <label class="block text-sm font-medium text-gray-700">{{ t('ruleName') }}</label>
      <input
        v-model="form.name"
        type="text"
        required
        class="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
      />
    </div>

    <div class="grid grid-cols-2 gap-4">
      <div>
        <label class="block text-sm font-medium text-gray-700">{{ t('ruleAction') }}</label>
        <select
          v-model="form.action"
          class="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        >
          <option value="block">Block</option>
          <option value="warn">Warn</option>
        </select>
      </div>
      <div>
        <label class="block text-sm font-medium text-gray-700">{{ t('ruleLimit') }}</label>
        <input
          v-model.number="limitMinutes"
          type="number"
          min="0"
          class="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
      </div>
    </div>

    <div class="grid grid-cols-2 gap-4">
      <div>
        <label class="block text-sm font-medium text-gray-700">{{ t('matchType') }}</label>
        <select
          v-model="form.matchType"
          class="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        >
          <option value="domain">Domain</option>
          <option value="glob">Glob</option>
          <option value="regex">Regex</option>
        </select>
      </div>
      <div>
        <label class="block text-sm font-medium text-gray-700">{{ t('rulePattern') }}</label>
        <input
          v-model="form.pattern"
          type="text"
          required
          class="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
      </div>
    </div>

    <div>
      <label class="block text-sm font-medium text-gray-700">{{ t('ruleSchedule') }}</label>
      <div v-for="(window, idx) in form.schedule" :key="idx" class="mt-2 flex items-center gap-2">
        <div class="flex gap-1">
          <button
            v-for="day in 7"
            :key="day - 1"
            type="button"
            class="h-8 w-8 rounded text-xs font-medium"
            :class="window.days.includes(day - 1) ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-600'"
            @click="toggleDay(window, day - 1)"
          >
            {{ dayLabel(day - 1) }}
          </button>
        </div>
        <input
          v-model="window.start"
          type="time"
          class="rounded-md border border-gray-300 px-2 py-1 text-sm"
        />
        <span class="text-gray-500">-</span>
        <input
          v-model="window.end"
          type="time"
          class="rounded-md border border-gray-300 px-2 py-1 text-sm"
        />
        <button type="button" class="text-red-500 hover:text-red-700" @click="removeWindow(idx)">×</button>
      </div>
      <button type="button" class="mt-2 text-sm text-indigo-600 hover:text-indigo-800" @click="addWindow">
        + {{ t('addSchedule') }}
      </button>
    </div>

    <div class="flex gap-2 pt-2">
      <button
        type="submit"
        class="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
      >
        {{ t('save') }}
      </button>
      <button
        type="button"
        class="rounded-md bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200"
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

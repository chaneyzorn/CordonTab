<template>
  <form class="space-y-4 rounded-lg border border-gray-200 bg-white p-4" @submit.prevent="submit">
    <div>
      <label class="block text-sm font-medium text-gray-700">{{ t('modeName') }}</label>
      <input
        v-model="form.name"
        type="text"
        required
        class="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
      />
    </div>

    <div>
      <label class="block text-sm font-medium text-gray-700">{{ t('description') }}</label>
      <input
        v-model="form.description"
        type="text"
        class="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
      />
    </div>

    <div>
      <label class="block text-sm font-medium text-gray-700">{{ t('selectRules') }}</label>
      <div class="mt-2 max-h-48 overflow-auto rounded-md border border-gray-200 p-2">
        <label
          v-for="rule in rules"
          :key="rule.id"
          class="flex items-center gap-2 py-1 text-sm"
        >
          <input
            v-model="form.ruleIds"
            type="checkbox"
            :value="rule.id"
            class="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
          />
          <span class="text-gray-700">{{ rule.name }}</span>
          <span class="text-xs text-gray-400">({{ rule.pattern }})</span>
        </label>
        <p v-if="!rules.length" class="text-sm text-gray-400">{{ t('noRules') }}</p>
      </div>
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
import { ref } from 'vue';
import type { Mode, Rule } from '../db/types';

const props = defineProps<{
  mode?: Mode;
  rules: Rule[];
}>();

const emit = defineEmits<{
  save: [mode: Mode];
  cancel: [];
}>();

const form = ref<Mode>({
  id: props.mode?.id || crypto.randomUUID(),
  name: props.mode?.name || '',
  description: props.mode?.description || '',
  type: 'custom',
  ruleIds: props.mode?.ruleIds ? [...props.mode.ruleIds] : [],
  order: props.mode?.order ?? 100,
  isActive: props.mode?.isActive ?? false,
});

function t(key: string): string {
  return chrome.i18n.getMessage(key);
}

function submit() {
  emit('save', { ...form.value });
}
</script>

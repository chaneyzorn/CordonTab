<template>
  <form class="space-y-5 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm" @submit.prevent="submit">
    <div>
      <label class="mb-1.5 block text-sm font-medium text-gray-700">{{ t('modeName') }}</label>
      <input
        v-if="!isPreset"
        v-model="form.name"
        type="text"
        required
        class="w-full rounded-xl border border-gray-200 bg-gray-50/50 px-4 py-2.5 text-sm text-gray-900 outline-none transition-all duration-200 placeholder:text-gray-400 focus:border-brand-300 focus:bg-white focus:ring-4 focus:ring-brand-500/10"
        :placeholder="t('modeName')"
      />
      <div
        v-else
        class="w-full cursor-not-allowed rounded-xl border border-gray-100 bg-gray-50 px-4 py-2.5 text-sm text-gray-500"
      >
        {{ displayName(form.name) }}
      </div>
    </div>

    <div>
      <label class="mb-1.5 block text-sm font-medium text-gray-700">{{ t('description') }}</label>
      <input
        v-if="!isPreset"
        v-model="form.description"
        type="text"
        class="w-full rounded-xl border border-gray-200 bg-gray-50/50 px-4 py-2.5 text-sm text-gray-900 outline-none transition-all duration-200 placeholder:text-gray-400 focus:border-brand-300 focus:bg-white focus:ring-4 focus:ring-brand-500/10"
        :placeholder="t('description')"
      />
      <div
        v-else
        class="w-full cursor-not-allowed rounded-xl border border-gray-100 bg-gray-50 px-4 py-2.5 text-sm text-gray-500"
      >
        {{ displayName(form.description || '') }}
      </div>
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
import { ref } from 'vue';
import type { Mode } from '../db/types';
import { displayName } from '../utils/i18n';

const props = defineProps<{
  mode?: Mode;
}>();

const emit = defineEmits<{
  save: [mode: Mode];
  cancel: [];
}>();

const isPreset = props.mode?.type === 'preset';

const form = ref<Mode>({
  id: props.mode?.id || crypto.randomUUID(),
  name: props.mode?.name || '',
  description: props.mode?.description || '',
  type: props.mode?.type || 'custom',
  order: props.mode?.order ?? 100,
});

function t(key: string): string {
  return chrome.i18n.getMessage(key);
}

function submit() {
  emit('save', JSON.parse(JSON.stringify(form.value)) as Mode);
}
</script>

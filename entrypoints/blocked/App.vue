<template>
  <div class="flex min-h-screen flex-col items-center justify-center bg-gray-50 p-6">
    <div class="w-full max-w-sm rounded-2xl border border-gray-100 bg-white p-8 text-center shadow-sm">
      <div class="mb-4 flex justify-center">
        <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-500">
          <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="9" />
            <path stroke-linecap="round" stroke-linejoin="round" d="M5.7 5.7l12.6 12.6" />
          </svg>
        </div>
      </div>

      <h1 class="mb-3 text-xl font-semibold text-gray-900">{{ blockTitle }}</h1>

      <div v-if="modeLabel" class="mb-5 flex justify-center">
        <span class="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700">
          {{ modeLabel }}
        </span>
      </div>

      <div class="mb-6 space-y-3 rounded-2xl border border-gray-100 bg-gray-50 p-4 text-left text-sm">
        <div class="flex items-center gap-3">
          <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-brand-500 shadow-sm">
            <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
            </svg>
          </div>
          <div class="min-w-0 flex-1">
            <div class="text-[10px] text-gray-400">{{ t('labelDomain') }}</div>
            <div class="truncate font-medium text-gray-800">{{ domain }}</div>
          </div>
        </div>

        <div v-if="ruleLabel" class="flex items-center gap-3">
          <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-brand-500 shadow-sm">
            <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M9.568 3H5.25A2.25 2.25 0 003 5.25v4.318c0 .597.237 1.17.659 1.591l9.581 9.581c.699.699 1.78.872 2.607.33a18.095 18.095 0 005.223-5.223c.542-.827.369-1.908-.33-2.607L11.16 3.66A2.25 2.25 0 009.568 3z" />
              <path stroke-linecap="round" stroke-linejoin="round" d="M6 6h.008v.008H6V6z" />
            </svg>
          </div>
          <div class="min-w-0 flex-1">
            <div class="text-[10px] text-gray-400">{{ t('labelRule') }}</div>
            <div class="truncate font-medium text-gray-800">{{ ruleLabel }}</div>
          </div>
        </div>

        <div class="flex items-center gap-3">
          <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-brand-500 shadow-sm">
            <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div class="min-w-0 flex-1">
            <div class="text-[10px] text-gray-400">{{ t('labelUsed') }}</div>
            <div class="font-medium text-gray-800">{{ formatDuration(usedSeconds) }}</div>
          </div>
        </div>

        <div v-if="limitSeconds" class="space-y-2 rounded-xl border border-gray-100 bg-white p-3">
          <div class="flex items-center justify-between">
            <span class="text-[10px] text-gray-400">{{ t('labelLimit') }}</span>
            <span class="font-medium text-gray-800">{{ formatDuration(limitSeconds) }}</span>
          </div>
          <div class="h-2 w-full overflow-hidden rounded-full bg-gray-100">
            <div
              class="h-full rounded-full bg-brand-400"
              :style="{ width: `${Math.min(100, Math.round((usedSeconds / limitSeconds) * 100))}%` }"
            />
          </div>
        </div>
      </div>

      <div class="flex flex-col gap-4">
        <button
          class="rounded-full bg-brand-400 px-5 py-3 text-sm font-semibold text-white shadow-sm shadow-brand-400/20 transition-all duration-200 hover:bg-brand-500 hover:shadow-md hover:shadow-brand-500/25"
          @click="closeTab"
        >
          {{ t('blockCloseTab') }}
        </button>

        <div v-if="allowOverride" class="space-y-2">
          <div class="text-xs font-medium text-gray-500">{{ t('temporaryAllow') }}</div>
          <div class="grid grid-cols-4 gap-2">
            <button
              v-for="m in overrideOptions"
              :key="m"
              class="rounded-full border border-amber-200 bg-white px-1 py-2 text-xs font-semibold text-amber-700 shadow-sm transition-all duration-200 hover:bg-amber-50 hover:text-amber-800"
              @click="allowTemporarily(m)"
            >
              {{ m }}{{ t('minutesShort') }}
            </button>
          </div>
        </div>
      </div>

      <div class="mt-5 flex justify-end">
        <BrandMark />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { displayName } from '../../utils/i18n';
import { sendMessage } from '../../utils/messaging';
import { formatDuration } from '../../utils/time';
import BrandMark from '../../components/BrandMark.vue';

const params = new URLSearchParams(location.search);
const fromUrl = params.get('from') || '';
const domain = params.get('domain') || '';
const ruleLabel = displayName(params.get('rule') || '');
const modeLabel = displayName(params.get('mode') || '');
const reason = params.get('reason') || 'schedule';
const usedSeconds = Number(params.get('used') || 0);
const limitSeconds = params.get('limit') ? Number(params.get('limit')) : undefined;
const allowOverride = params.get('noOverride') !== '1';

const overrideOptions = [5, 15, 30, 60];

function t(key: string): string {
  return chrome.i18n.getMessage(key);
}

const blockTitle = computed(() => {
  const key =
    reason === 'limit' ? 'blockTitleLimit' : reason === 'schedule' ? 'blockTitleSchedule' : 'blockTitleAlways';
  return t(key);
});

async function allowTemporarily(minutes: number) {
  await sendMessage({ type: 'QUICK_OVERRIDE_DOMAIN', domain, seconds: minutes * 60 }).catch(() => {});
  if (fromUrl) {
    location.replace(fromUrl);
  }
}

function closeTab() {
  sendMessage({ type: 'CLOSE_TAB' }).catch(() => {});
}
</script>

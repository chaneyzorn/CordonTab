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
        <span
          class="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700"
        >
          {{ modeLabel }}
        </span>
      </div>

      <RuleInfoCard :domain="domain" :rule-name="ruleName" :used-seconds="usedSeconds" :limit-seconds="limitSeconds" />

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

      <div class="mt-5 flex justify-center">
        <BrandMark slogan />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { displayName, t } from '../../utils/i18n';
import { sendMessage } from '../../utils/messaging';
import BrandMark from '../../components/BrandMark.vue';
import RuleInfoCard from '../../components/RuleInfoCard.vue';

const params = new URLSearchParams(location.search);
const fromUrl = params.get('from') || '';
const domain = params.get('domain') || '';
// Pass preset i18n keys through untranslated: child components resolve them
// reactively, after the locale override has loaded from storage.
const ruleName = params.get('rule') || '';
const modeLabel = computed(() => displayName(params.get('mode') || ''));
const reason = params.get('reason') || 'schedule';
const usedSeconds = Number(params.get('used') || 0);
const limitSeconds = params.get('limit') ? Number(params.get('limit')) : undefined;
const allowOverride = params.get('noOverride') !== '1';

const overrideOptions = [5, 15, 30, 60];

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

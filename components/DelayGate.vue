<template>
  <div
    class="fixed inset-0 z-[2147483647] flex flex-col items-center justify-center bg-gradient-to-b from-brand-50 to-white p-6"
  >
    <div class="w-full max-w-sm rounded-2xl border border-gray-100 bg-white p-8 text-center shadow-sm">
      <div class="mb-4 flex justify-center">
        <div class="relative h-24 w-24">
          <svg class="h-24 w-24 -rotate-90" viewBox="0 0 120 120">
            <circle cx="60" cy="60" r="54" fill="none" stroke="#d9eede" stroke-width="6" />
            <circle
              cx="60"
              cy="60"
              r="54"
              fill="none"
              stroke="#7bbd8d"
              stroke-width="6"
              stroke-linecap="round"
              :stroke-dasharray="circumference"
              :stroke-dashoffset="dashOffset"
              class="transition-all duration-1000 ease-linear"
            />
          </svg>
          <div class="absolute inset-0 flex items-center justify-center">
            <span class="text-3xl font-semibold tabular-nums text-brand-700">{{ remaining }}</span>
          </div>
        </div>
      </div>

      <h2 class="mb-1 text-xl font-semibold text-gray-900">{{ t('delayGateTitle') }}</h2>
      <p class="mb-5 text-xs text-gray-400">{{ t('delayGateHint') }}</p>

      <div v-if="modeName" class="mb-5 flex justify-center">
        <span
          class="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700"
        >
          {{ displayModeName }}
        </span>
      </div>

      <RuleInfoCard :domain="domain" :rule-name="ruleName" :used-seconds="usedSeconds" :limit-seconds="limitSeconds" />

      <div class="mt-5 flex justify-center">
        <BrandMark slogan />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { displayName } from '../utils/i18n';
import BrandMark from './BrandMark.vue';
import RuleInfoCard from './RuleInfoCard.vue';

const props = withDefaults(
  defineProps<{
    domain: string;
    seconds: number;
    ruleName?: string;
    modeName?: string;
    usedSeconds?: number;
    limitSeconds?: number;
  }>(),
  { ruleName: '', modeName: '', usedSeconds: 0 },
);

const emit = defineEmits<{
  done: [];
}>();

const remaining = ref(Math.max(1, Math.round(props.seconds || 10)));
const circumference = 2 * Math.PI * 54;

const dashOffset = computed(() => {
  const total = Math.max(1, Math.round(props.seconds || 10));
  return circumference * (1 - remaining.value / total);
});

const displayModeName = computed(() => displayName(props.modeName || ''));

let timer: ReturnType<typeof setInterval> | undefined;

function t(key: string): string {
  return chrome.i18n.getMessage(key);
}

onMounted(() => {
  timer = setInterval(() => {
    remaining.value -= 1;
    if (remaining.value <= 0) {
      clearInterval(timer);
      emit('done');
    }
  }, 1000);
});

onUnmounted(() => {
  if (timer) clearInterval(timer);
});
</script>

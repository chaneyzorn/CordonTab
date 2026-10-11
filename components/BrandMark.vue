<template>
  <span class="flex items-center gap-1.5">
    <svg viewBox="0 0 128 128" :class="iconClass">
      <circle cx="64" cy="64" r="64" fill="#67b279" />
      <circle cx="64" cy="64" r="44" fill="none" stroke="#ffffff" stroke-width="10" />
      <path
        d="M64 30 L64 64 L88 80"
        fill="none"
        stroke="#ffffff"
        stroke-width="10"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <path d="M30 64 L44 64" fill="none" stroke="#f59e0b" stroke-width="10" stroke-linecap="round" />
    </svg>
    <span class="font-medium tracking-wide" :class="textClass">{{ t('extName') }}</span>
    <template v-if="slogan">
      <span class="text-gray-300">·</span>
      <span :class="sloganClass">{{ t('extSlogan') }}</span>
    </template>
  </span>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    iconClass?: string;
    textClass?: string;
    slogan?: boolean;
    sloganClass?: string;
  }>(),
  {
    iconClass: 'h-3.5 w-3.5',
    textClass: 'text-[10px] text-gray-400',
    slogan: false,
    sloganClass: 'text-[10px] text-gray-300',
  },
);

function t(key: string): string {
  return chrome.i18n.getMessage(key);
}
</script>

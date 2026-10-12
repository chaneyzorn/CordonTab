<template>
  <span class="flex items-center gap-1.5">
    <BrandLogo :class="iconClass" />
    <span class="font-medium tracking-wide" :class="textClass">{{ t('extName') }}</span>
    <template v-if="slogan">
      <span class="text-gray-300">·</span>
      <span :class="sloganClass">{{ t('extSlogan') }}</span>
    </template>
  </span>
</template>

<script setup lang="ts">
import BrandLogo from './BrandLogo.vue';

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

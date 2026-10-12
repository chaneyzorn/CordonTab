<template>
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 128 128"
    :width="size"
    :height="size"
    role="img"
    aria-label="CordonTab"
  >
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
</template>

<script setup lang="ts">
// The brand mark, inlined from public/icon/icon.svg so it renders crisply at
// any size without an extra request. The manifest PNGs stay the store-side
// masters; this component is for in-extension UI. Pass `size` for a fixed
// pixel size, or omit it and control sizing with a class (e.g. `h-4 w-4`).
defineProps<{ size?: number }>();
</script>

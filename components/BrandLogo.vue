<template>
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 128 128"
    :width="size"
    :height="size"
    role="img"
    aria-label="CordonTab"
  >
    <defs>
      <filter id="ct-logo-shadow" x="-30%" y="-30%" width="160%" height="160%">
        <feDropShadow dx="1" dy="1.5" stdDeviation="1.5" flood-color="#134023" flood-opacity="0.22" />
      </filter>
    </defs>
    <circle cx="64" cy="64" r="64" fill="#a1cfac" />
    <circle cx="64" cy="64" r="42.67" fill="#67b279" />
    <circle cx="64" cy="64" r="21.33" fill="#549a6c" />
    <g filter="url(#ct-logo-shadow)">
      <path d="M64 64 L86.82 15.06" stroke="#6b7280" stroke-width="16" stroke-linecap="round" fill="none" />
      <path d="M64 64 L105.85 50.4" stroke="#d1d5db" stroke-width="16" stroke-linecap="round" fill="none" />
      <path d="M64 64 L93.14 79.49" stroke="#f3f4f6" stroke-width="16" stroke-linecap="round" fill="none" />
    </g>
  </svg>
</template>

<script setup lang="ts">
// The brand mark, kept in sync with public/icon/icon.svg so it renders
// crisply at any size without an extra request. The manifest PNGs are
// rendered by scripts/generate-icons.py; this component is for in-extension
// UI. Pass `size` for a fixed pixel size, or omit it and control sizing with
// a class (e.g. `h-4 w-4`).
defineProps<{ size?: number }>();
</script>

import type { Config } from 'tailwindcss';

export default {
  content: [
    './entrypoints/**/*.{html,ts,vue,tsx}',
    './components/**/*.vue',
    './composables/**/*.ts',
  ],
  theme: {
    extend: {},
  },
  plugins: [],
} satisfies Config;

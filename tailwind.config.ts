import type { Config } from 'tailwindcss';

export default {
  content: [
    './entrypoints/**/*.{html,ts,vue,tsx}',
    './views/**/*.{html,ts,vue,tsx}',
    './components/**/*.vue',
    './composables/**/*.ts',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f0f8f2',
          100: '#d9eede',
          200: '#b3dec0',
          300: '#8ec9a2',
          400: '#7bbd8d',
          500: '#67b279',
          600: '#4a915d',
          700: '#377148',
          800: '#255033',
          900: '#15301d',
        },
      },
    },
  },
  plugins: [],
} satisfies Config;

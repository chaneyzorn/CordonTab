import { defineConfig } from 'wxt';
import vue from '@vitejs/plugin-vue';
import { mkdirSync, writeFileSync } from 'node:fs';
import enMessages from './i18n/locales/en.json';
import zhCNMessages from './i18n/locales/zh-CN.json';
import { renderIcons } from './scripts/generate-icons';

// The single source of truth for UI strings is i18n/locales. Chrome still
// requires a _locales directory inside the extension for manifest __MSG_*__
// placeholders, so regenerate it here on every config load to keep the two
// in sync. public/_locales is generated output and not tracked by git.
const CHROME_LOCALE_FILES: Record<string, unknown> = {
  en: enMessages,
  zh_CN: zhCNMessages,
};
for (const [dir, messages] of Object.entries(CHROME_LOCALE_FILES)) {
  mkdirSync(`public/_locales/${dir}`, { recursive: true });
  writeFileSync(`public/_locales/${dir}/messages.json`, JSON.stringify(messages, null, 2) + '\n');
}

// Manifest PNG icons are likewise generated output (rasterized from
// public/icon/icon.svg) and not tracked by git.
renderIcons();

export default defineConfig({
  vite: () => ({
    plugins: [vue()],
  }),
  hooks: {
    'build:manifestGenerated': (_wxt, manifest) => {
      delete (manifest as any).options_ui;
    },
  },
  manifest: {
    name: '__MSG_extName__',
    description: '__MSG_extDescription__',
    default_locale: 'en',
    permissions: ['tabs', 'storage', 'alarms', 'idle', 'scripting', 'webNavigation'],
    optional_permissions: ['notifications'],
    host_permissions: ['http://*/*', 'https://*/*'],
    action: {
      default_popup: 'popup.html',
      default_title: '__MSG_extName__',
    },
    options_page: 'options.html',
    icons: {
      16: 'icon/16.png',
      32: 'icon/32.png',
      48: 'icon/48.png',
      128: 'icon/128.png',
    },
  },
  runner: {
    startUrls: ['https://example.com'],
  },
});

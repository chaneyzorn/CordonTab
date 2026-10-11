import { defineConfig } from 'wxt';
import vue from '@vitejs/plugin-vue';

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

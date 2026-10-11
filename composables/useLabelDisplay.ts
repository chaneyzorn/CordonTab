import { ref, onMounted, onUnmounted } from 'vue';
import { liveQuery } from 'dexie';
import { db } from '../db/dexie';
import { getLabelDisplayI18nKey, getOwnPageI18nKey } from '../utils/domain';

// Stats rows and debug sessions only carry the storage label (e.g.
// "chrome-extension:<id>"), often without the URL. This turns a label into a
// readable name: static i18n for browser pages, per-page labels for our own
// extension (page-precise when the URL is available), the captured tab title
// for other extensions, and raw passthrough for real domains.
export function useLabelDisplay() {
  const extNames = ref<Record<string, string>>({});
  let sub: import('dexie').Subscription | undefined;

  onMounted(() => {
    sub = liveQuery(() => db.extNames.toArray()).subscribe({
      next: (rows) => {
        extNames.value = Object.fromEntries(rows.map((r) => [r.id, r.name]));
      },
    });
  });
  onUnmounted(() => sub?.unsubscribe());

  function t(key: string): string {
    return chrome.i18n.getMessage(key);
  }

  function displayLabel(label: string, url?: string): string {
    if (url) {
      const ownKey = getOwnPageI18nKey(url);
      if (ownKey) return `${t('extName')} · ${t(ownKey)}`;
    }
    if (label.startsWith('chrome-extension:')) {
      const id = label.slice('chrome-extension:'.length);
      if (id === chrome.runtime.id) return t('extName');
      return extNames.value[id] || t('pageChromeExtension');
    }
    const key = getLabelDisplayI18nKey(label);
    return key ? t(key) : label;
  }

  return { displayLabel };
}

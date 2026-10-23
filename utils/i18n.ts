import { ref } from 'vue';
import en from '../i18n/locales/en.json';
import zhCN from '../i18n/locales/zh-CN.json';

export type Locale = 'en' | 'zh-CN';

export interface LocaleOption {
  id: Locale;
  /** Name in the language itself, so the list stays readable in any UI language. */
  nativeName: string;
}

// Adding a language: drop <locale>.json into i18n/locales, register it here
// and in MESSAGES below, and add its Chrome-style directory name to
// CHROME_LOCALE_FILES in wxt.config.ts.
export const SUPPORTED_LOCALES: LocaleOption[] = [
  { id: 'en', nativeName: 'English' },
  { id: 'zh-CN', nativeName: '简体中文' },
];

interface MessageEntry {
  message: string;
  placeholders?: Record<string, { content: string }>;
}

type MessageTable = Record<string, MessageEntry>;
const MESSAGES: Record<Locale, MessageTable> = { en, 'zh-CN': zhCN };

const LOCALE_STORAGE_KEY = 'localeOverride';

/** The user's explicit choice in settings, or 'auto' to follow the browser. */
export const localeOverride = ref<Locale | 'auto'>('auto');
/**
 * The locale actually used for rendering. Module-level and reactive: t()
 * reads it, so every template re-renders when the language changes.
 */
export const activeLocale = ref<Locale>(browserLocale());

function isLocale(value: unknown): value is Locale {
  return SUPPORTED_LOCALES.some((l) => l.id === value);
}

function browserLocale(): Locale {
  const ui = (chrome.i18n.getUILanguage() || 'en').toLowerCase();
  const exact = SUPPORTED_LOCALES.find((l) => l.id.toLowerCase() === ui);
  if (exact) return exact.id;
  const primary = ui.split('-')[0];
  const byPrimary = SUPPORTED_LOCALES.find((l) => l.id.toLowerCase().split('-')[0] === primary);
  return byPrimary?.id ?? 'en';
}

function applyOverride(value: unknown): void {
  if (isLocale(value)) {
    localeOverride.value = value;
    activeLocale.value = value;
  } else {
    localeOverride.value = 'auto';
    activeLocale.value = browserLocale();
  }
}

// chrome.storage.local is reachable from every context (pages, content
// scripts, service worker), so the override propagates without messaging.
void chrome.storage.local.get(LOCALE_STORAGE_KEY).then((data) => {
  applyOverride(data[LOCALE_STORAGE_KEY]);
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !(LOCALE_STORAGE_KEY in changes)) return;
  applyOverride(changes[LOCALE_STORAGE_KEY].newValue);
});

export async function setLocaleOverride(locale: Locale | 'auto'): Promise<void> {
  if (locale === 'auto') {
    await chrome.storage.local.remove(LOCALE_STORAGE_KEY);
  } else {
    await chrome.storage.local.set({ [LOCALE_STORAGE_KEY]: locale });
  }
}

export function t(key: string, substitutions?: (string | number)[]): string {
  const table = MESSAGES[activeLocale.value] ?? MESSAGES.en;
  const entry = table[key] ?? MESSAGES.en[key];
  if (!entry) return '';
  let message = entry.message;
  // Positional substitutions, mirroring chrome.i18n: $1..$9 come straight
  // from the caller, while named $NAME$ tokens resolve through the entry's
  // placeholders map (whose content is itself positional, e.g. "$1").
  const positional = (n: string) => String(substitutions?.[Number(n) - 1] ?? '');
  for (const [name, placeholder] of Object.entries(entry.placeholders ?? {})) {
    const value = placeholder.content.replace(/\$(\d)/g, (_, n) => positional(n));
    message = message.replace(new RegExp(`\\$${name}\\$`, 'gi'), () => value);
  }
  if (substitutions) {
    message = message.replace(/\$(\d)/g, (_, n) => positional(n));
  }
  return message;
}

/** Translate a message key, falling back to the raw key (user text) itself. */
export function displayName(key: string): string {
  if (!key) return '';
  return t(key) || key;
}

const DAY_KEYS = [
  'daySunShort',
  'dayMonShort',
  'dayTueShort',
  'dayWedShort',
  'dayThuShort',
  'dayFriShort',
  'daySatShort',
];

/** Short weekday label indexed by JS getDay() (0 = Sunday). */
export function dayShortLabel(day: number): string {
  return t(DAY_KEYS[day]);
}

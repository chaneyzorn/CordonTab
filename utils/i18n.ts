export function displayName(key: string): string {
  if (!key) return '';
  const translated = chrome.i18n.getMessage(key);
  return translated || key;
}

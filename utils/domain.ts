export function normalizeDomain(domain?: string): string | undefined {
  if (!domain) return undefined;
  return domain.toLowerCase().replace(/^www\./, '');
}

export function getDomain(url?: string): string | undefined {
  if (!url) return undefined;
  try {
    if (!url.startsWith('http://') && !url.startsWith('https://')) return undefined;
    const { hostname } = new URL(url);
    return normalizeDomain(hostname) || undefined;
  } catch {
    return undefined;
  }
}

export function isValidHttpUrl(url?: string): boolean {
  if (!url) return false;
  return url.startsWith('http://') || url.startsWith('https://');
}

export function isChromeInternalUrl(url?: string): boolean {
  if (!url) return false;
  return (
    url.startsWith('chrome://') ||
    url.startsWith('chrome-extension://') ||
    url.startsWith('about:') ||
    url.startsWith('edge://') ||
    url.startsWith('data:')
  );
}

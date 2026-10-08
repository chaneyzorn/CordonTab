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

export function getDomainLabel(url?: string): string | undefined {
  if (!url) return undefined;

  // Prefer real domain for normal websites
  const domain = getDomain(url);
  if (domain) return domain;

  try {
    const parsed = new URL(url);
    const protocol = parsed.protocol;

    if (protocol === 'chrome:' || protocol === 'edge:') {
      // e.g. chrome://newtab/ -> "chrome-newtab"
      const path = parsed.pathname.replace(/^\/+|\/+$/g, '');
      return path ? `chrome-${path}` : 'chrome-internal';
    }

    if (protocol === 'chrome-extension:') {
      return 'chrome-extension';
    }

    if (protocol === 'about:') {
      return parsed.hostname || parsed.pathname.replace(/\//g, '') || 'about';
    }

    if (protocol === 'file:') {
      return 'local-file';
    }

    if (protocol === 'data:') {
      return 'data-url';
    }
  } catch {
    // ignore
  }

  return 'other';
}

export function normalizeDomain(domain?: string): string | undefined {
  if (!domain) return undefined;
  return domain.toLowerCase().replace(/^www\./, '');
}

function isPrivateIpOrLocalhost(hostname: string): boolean {
  const lower = hostname.toLowerCase();

  if (lower === 'localhost' || lower === '[::1]') return true;

  const parts = lower.split('.');
  if (parts.length === 4) {
    const nums = parts.map((p) => parseInt(p, 10));
    if (nums.every((n) => !Number.isNaN(n) && n >= 0 && n <= 255)) {
      const [a, b] = nums;
      if (a === 127 || a === 10) return true;
      if (a === 172 && b >= 16 && b <= 31) return true;
      if (a === 192 && b === 168) return true;
    }
  }

  // IPv6 unique local addresses (fc00::/7)
  if (lower.startsWith('[fc') || lower.startsWith('[fd')) return true;

  return false;
}

export function getDomain(url?: string): string | undefined {
  if (!url) return undefined;
  try {
    // Unwrap blob:, filesystem: and view-source: URLs to their inner origin
    // (e.g. blob:http://127.0.0.1:3000/uuid -> http://127.0.0.1:3000/uuid)
    let target = url;
    while (target.startsWith('blob:') || target.startsWith('filesystem:') || target.startsWith('view-source:')) {
      target = target.slice(target.indexOf(':') + 1);
    }
    if (!target.startsWith('http://') && !target.startsWith('https://')) return undefined;
    const { hostname, port } = new URL(target);
    const normalized = normalizeDomain(hostname) || undefined;
    if (!normalized) return undefined;

    // For localhost and private IPs, include the port so that different local
    // services (e.g. 127.0.0.1:3000 vs 127.0.0.1:8080) are tracked separately.
    if (port && isPrivateIpOrLocalhost(hostname)) {
      return `${normalized}:${port}`;
    }

    return normalized;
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
    url.startsWith('chrome-untrusted://') ||
    url.startsWith('devtools://') ||
    url.startsWith('view-source:') ||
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

  // view-source: of a non-http inner URL (e.g. view-source:chrome://newtab/)
  if (url.startsWith('view-source:')) {
    const inner = url.slice('view-source:'.length);
    if (inner && inner !== url) return getDomainLabel(inner);
  }

  try {
    const parsed = new URL(url);
    const protocol = parsed.protocol;

    if (protocol === 'chrome:' || protocol === 'edge:') {
      // e.g. chrome://newtab/ -> "chrome-newtab"
      // Chrome-style URLs put the path-like component in the hostname.
      const path = parsed.hostname || parsed.pathname.replace(/^\/+|\/+$/g, '');
      return path ? `chrome-${path}` : 'chrome-internal';
    }

    if (protocol === 'chrome-untrusted:') {
      // Sandboxed renderer of Chrome pages (e.g. chrome-untrusted://new-tab-page/)
      const path = parsed.hostname || parsed.pathname.replace(/^\/+|\/+$/g, '');
      return path ? `chrome-untrusted-${path}` : 'chrome-internal';
    }

    if (protocol === 'chrome-extension:') {
      // Key by the extension's stable ID. Readability is the display layer's
      // job: own pages map to precise i18n labels, other extensions resolve
      // through captured tab titles, falling back to a generic label.
      return parsed.hostname ? `chrome-extension:${parsed.hostname}` : 'chrome-extension';
    }

    if (protocol === 'devtools:') {
      return 'devtools';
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

const INTERNAL_PAGE_I18N_KEYS: Record<string, string> = {
  'chrome-newtab': 'pageChromeNewtab',
  'chrome-bookmarks': 'pageChromeBookmarks',
  'chrome-history': 'pageChromeHistory',
  'chrome-settings': 'pageChromeSettings',
  'chrome-extensions': 'pageChromeExtensions',
  'chrome-downloads': 'pageChromeDownloads',
  'chrome-internal': 'pageBrowserInternal',
  'chrome-extension': 'pageChromeExtension',
  devtools: 'pageDevtools',
  blank: 'pageBlank',
  'local-file': 'pageLocalFile',
  'data-url': 'pageDataUrl',
};

// Label (storage key) -> display i18n key. Labels that are real domains
// return undefined and display raw; readability of special labels is resolved
// here, never in the storage layer.
export function getLabelDisplayI18nKey(label?: string): string | undefined {
  if (!label) return undefined;

  if (label in INTERNAL_PAGE_I18N_KEYS) {
    return INTERNAL_PAGE_I18N_KEYS[label];
  }

  // chrome-extension:<id> keys; the bare legacy label is in the map above
  if (label.startsWith('chrome-extension:')) {
    return 'pageChromeExtension';
  }

  if (label.startsWith('chrome-') || label.startsWith('chrome-untrusted-')) {
    return 'pageBrowserInternal';
  }

  if (label === 'other') {
    return 'pageInternal';
  }

  return undefined;
}

// Category of a stats label, for the type icons shown next to display names.
// 'internal' covers browser pages (chrome-*, devtools, about/blank, other).
export type LabelKind = 'domain' | 'extension' | 'internal' | 'file' | 'data';

export function getLabelKind(label?: string): LabelKind {
  if (!label) return 'domain';
  if (label.startsWith('chrome-extension')) return 'extension';
  if (label === 'local-file') return 'file';
  if (label === 'data-url') return 'data';
  if (label === 'devtools' || label === 'other' || label.startsWith('chrome-') || label in INTERNAL_PAGE_I18N_KEYS) {
    return 'internal';
  }
  return 'domain';
}

// Own extension pages get precise per-page labels (options / blocked / delay).
const OWN_EXTENSION_PAGE_I18N_KEYS: Record<string, string> = {
  '/options.html': 'pageOwnOptions',
  '/blocked.html': 'pageOwnBlocked',
  '/delay.html': 'pageOwnDelay',
  '/popup.html': 'pageOwnPopup',
};

export function getOwnPageI18nKey(url?: string): string | undefined {
  if (!url?.startsWith('chrome-extension:')) return undefined;
  try {
    const ownId = globalThis.chrome?.runtime?.id;
    if (!ownId) return undefined;
    const parsed = new URL(url);
    if (parsed.hostname !== ownId) return undefined;
    return OWN_EXTENSION_PAGE_I18N_KEYS[parsed.pathname];
  } catch {
    return undefined;
  }
}

export function getDomainDisplayI18nKey(url?: string): string | undefined {
  if (!url) return undefined;

  // Normal websites (including IP addresses like 127.0.0.1) should show their domain as-is
  if (getDomain(url)) return undefined;

  const ownKey = getOwnPageI18nKey(url);
  if (ownKey) return ownKey;

  return getLabelDisplayI18nKey(getDomainLabel(url)) ?? 'pageInternal';
}

export interface ActiveSession {
  tabId: number;
  windowId: number;
  url: string;
  domain: string;
  startedAt: number;
}

export interface BackgroundState {
  activeSessions: Map<number, ActiveSession>; // windowId -> session
  countedTabs: Map<number, string>; // tabId -> last counted domain
  focusedWindowId: number | null;
  idleState: chrome.idle.IdleState;
  overrides: Map<string, number>; // domain -> until timestamp
}

export const state: BackgroundState = {
  activeSessions: new Map(),
  countedTabs: new Map(),
  focusedWindowId: null,
  idleState: 'active',
  overrides: new Map(),
};

export function isOverridden(domain: string): boolean {
  const until = state.overrides.get(domain);
  if (!until) return false;
  if (Date.now() > until) {
    state.overrides.delete(domain);
    return false;
  }
  return true;
}

export function setOverride(domain: string, minutes: number): void {
  state.overrides.set(domain, Date.now() + minutes * 60 * 1000);
}

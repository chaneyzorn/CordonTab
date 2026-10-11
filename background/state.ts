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
  blockedTabs: Map<number, string>; // tabId -> ruleId currently blocking the tab
  recentRedirects: Map<number, { url: string; at: number }>; // tabId -> last redirect target (loop guard)
  delayPasses: Map<number, { url: string; at: number }>; // tabId -> one-shot pass after a completed delay gate
  focusedWindowId: number | null;
  idleState: chrome.idle.IdleState;
}

export const state: BackgroundState = {
  activeSessions: new Map(),
  countedTabs: new Map(),
  blockedTabs: new Map(),
  recentRedirects: new Map(),
  delayPasses: new Map(),
  focusedWindowId: null,
  idleState: 'active',
};

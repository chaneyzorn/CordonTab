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
}

export const state: BackgroundState = {
  activeSessions: new Map(),
  countedTabs: new Map(),
  focusedWindowId: null,
  idleState: 'active',
};

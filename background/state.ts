export interface ActiveSession {
  tabId: number;
  windowId: number;
  url: string;
  domain: string;
  // When the user started watching; never moves, so "current session elapsed"
  // stays continuous across minutely syncs.
  startedAt: number;
  // Accounting cursor: seconds up to this point have been flushed to the DB.
  flushedAt: number;
  // Set while the machine is idle/locked: timing is paused but the session
  // stays alive so a short interruption can be bridged on resume.
  suspendedAt?: number;
}

export interface BackgroundState {
  activeSessions: Map<number, ActiveSession>; // windowId -> session
  countedTabs: Map<number, string>; // tabId -> last counted domain
  blockedTabs: Map<number, string>; // tabId -> ruleId currently blocking the tab
  recentRedirects: Map<number, { url: string; at: number }>; // tabId -> last redirect target (loop guard)
  delayPasses: Map<number, { url: string; at: number }>; // tabId -> one-shot pass after a completed delay gate
  focusedWindowId: number | null;
  idleState: chrome.idle.IdleState;
  // Wall-clock "browser in use" cursor for the dailyTotals metric: non-null
  // while at least one session is actively timing; the span since the cursor
  // is unaccounted. Null while every session is stopped or idle-suspended.
  dailyCursor: number | null;
}

export const state: BackgroundState = {
  activeSessions: new Map(),
  countedTabs: new Map(),
  blockedTabs: new Map(),
  recentRedirects: new Map(),
  delayPasses: new Map(),
  focusedWindowId: null,
  idleState: 'active',
  dailyCursor: null,
};

import {
  db,
  logEvent,
  logDebugEvent,
  addSeconds,
  incrementOpenCount,
  getStat,
  getAllRules,
  getModeById,
  getActiveMode,
  getSettings,
  updateSettings,
  getAllModes,
  saveMode,
  saveRule,
  getDebugEvents,
  clearDebugEvents,
} from '../db';
import { state, isOverridden, setOverride } from './state';
import type { ActiveSession } from './state';
import { getDomain, getDomainLabel, isChromeInternalUrl, isValidHttpUrl } from '../utils/domain';
import { dateString, formatDuration } from '../utils/time';
import { findBlockingRule } from '../utils/matcher';
import { PRESET_MODES, PRESET_RULES } from '../utils/constants';
import { sendTabMessage } from '../utils/messaging';
import type { BlockMessage, AllowMessage } from '../utils/messaging';

const OPEN_COUNT_DEBOUNCE_MS = 30 * 60 * 1000; // 30 minutes
const AGGREGATION_INTERVAL_MINUTES = 1;

let lastOpenAt: Map<string, number> = new Map();
let lastAlarmName: string | null = null;

async function debug(record: Omit<import('../db/types').DebugEvent, 'id'>): Promise<void> {
  await logDebugEvent(record).catch(() => {
    // ignore
  });
}

export async function initializeDatabase(): Promise<void> {
  const settings = await getSettings();

  // First install: create presets
  const existingRules = await getAllRules();
  if (existingRules.length === 0) {
    await db.rules.bulkAdd(PRESET_RULES);
  }

  const existingModes = await getAllModes();
  if (existingModes.length === 0) {
    await db.modes.bulkAdd(PRESET_MODES);
    await updateSettings({ activeModeId: PRESET_MODES[0].id });
  } else if (!settings.activeModeId) {
    const active = existingModes.find((m) => m.isActive) || existingModes[0];
    await updateSettings({ activeModeId: active.id });
  }
}

async function finalizeSession(session: ActiveSession, until: number): Promise<void> {
  if (!session || until <= session.startedAt) return;
  const seconds = Math.floor((until - session.startedAt) / 1000);
  if (seconds <= 0) return;

  const date = dateString(session.startedAt);
  await debug({
    type: 'sessionFinalized',
    timestamp: until,
    tabId: session.tabId,
    windowId: session.windowId,
    url: session.url,
    domain: session.domain,
    details: `${seconds}s for ${date}`,
  });
  addSeconds(date, session.domain, seconds, until).catch(console.error);
}

export async function handleTabActivated(activeInfo: chrome.tabs.TabActiveInfo): Promise<void> {
  const { tabId, windowId } = activeInfo;
  const now = Date.now();

  if (state.activeSession) {
    await await finalizeSession(state.activeSession, now);
  }

  try {
    const tab = await chrome.tabs.get(tabId);
    await debug({
      type: 'tabActivated',
      timestamp: now,
      tabId,
      windowId,
      url: tab.url,
      domain: getDomainLabel(tab.url) || '',
      title: tab.title,
    });
    await startSession(tabId, windowId, tab.url, tab.title);
  } catch {
    state.activeSession = null;
  }
}

export async function handleTabUpdated(
  tabId: number,
  changeInfo: chrome.tabs.TabChangeInfo,
  tab: chrome.tabs.Tab
): Promise<void> {
  if (!tab.active) return;
  const now = Date.now();

  if (changeInfo.url) {
    await debug({
      type: 'tabUpdated',
      timestamp: now,
      tabId,
      windowId: tab.windowId,
      url: tab.url,
      domain: getDomainLabel(tab.url) || '',
      title: tab.title,
      details: state.activeSession?.tabId === tabId ? 'active tab url changed' : 'active tab updated',
    });
    if (state.activeSession && state.activeSession.tabId === tabId) {
      await finalizeSession(state.activeSession, now);
      await startSession(tabId, tab.windowId ?? state.activeSession.windowId, tab.url, tab.title);
    }
  } else if (changeInfo.status === 'complete' && tab.active) {
    await debug({
      type: 'tabUpdated',
      timestamp: now,
      tabId,
      windowId: tab.windowId,
      url: tab.url,
      domain: getDomainLabel(tab.url) || '',
      title: tab.title,
      details: 'active tab load complete',
    });
    await ensureSession(tab);
  }
}

export async function handleWindowFocusChanged(windowId: number): Promise<void> {
  const now = Date.now();
  const previousWindowId = state.focusedWindowId;
  state.focusedWindowId = windowId === chrome.windows.WINDOW_ID_NONE ? null : windowId;

  await debug({
    type: 'windowFocused',
    timestamp: now,
    windowId: previousWindowId ?? undefined,
    details: windowId === chrome.windows.WINDOW_ID_NONE ? 'window lost focus' : `focused window ${windowId}`,
  });

  if (windowId === chrome.windows.WINDOW_ID_NONE) {
    if (state.activeSession) {
      await finalizeSession(state.activeSession, now);
      state.activeSession = null;
    }
    return;
  }

  try {
    const tabs = await chrome.tabs.query({ active: true, windowId });
    const activeTab = tabs[0];
    if (activeTab?.id) {
      if (state.activeSession) {
        await finalizeSession(state.activeSession, now);
      }
      await startSession(activeTab.id, activeTab.windowId, activeTab.url, activeTab.title);
    } else {
      await debug({
        type: 'windowFocused',
        timestamp: Date.now(),
        windowId,
        details: 'no active tab found after window focus change',
      });
    }
  } catch (err) {
    await debug({
      type: 'windowFocused',
      timestamp: Date.now(),
      windowId,
      details: `query active tab failed: ${err}`,
    });
  }
}

export async function handleTabRemoved(tabId: number, removeInfo?: chrome.tabs.TabRemoveInfo): Promise<void> {
  const now = Date.now();
  if (state.activeSession && state.activeSession.tabId === tabId) {
    await finalizeSession(state.activeSession, now);
    state.activeSession = null;
  }
  await debug({
    type: 'tabRemoved',
    timestamp: now,
    tabId,
    windowId: removeInfo?.windowId,
    details: state.activeSession?.tabId === tabId ? 'active tab removed' : 'background tab removed',
  });
  await logEvent({ type: 'tabRemoved', timestamp: now, tabId });
}

async function ensureSession(tab: chrome.tabs.Tab): Promise<void> {
  if (!tab.id || !tab.url) return;
  if (state.activeSession && state.activeSession.tabId === tab.id) return;

  if (state.activeSession) {
    await finalizeSession(state.activeSession, Date.now());
  }
  await startSession(tab.id, tab.windowId, tab.url, tab.title);
}

async function startSession(
  tabId: number | undefined,
  windowId: number | undefined,
  url: string | undefined,
  title: string | undefined
): Promise<void> {
  if (!tabId || !windowId) return;

  const domain = getDomainLabel(url) || '';
  const realDomain = getDomain(url);
  const now = Date.now();

  state.activeSession = {
    tabId,
    windowId,
    url: url || '',
    domain,
    startedAt: now,
  };

  await debug({
    type: 'sessionStarted',
    timestamp: now,
    tabId,
    windowId,
    url,
    domain,
    title,
    details: domain ? `tracking ${domain}` : 'no trackable domain',
  });

  if (realDomain && isValidHttpUrl(url)) {
    const last = lastOpenAt.get(realDomain);
    if (!last || now - last > OPEN_COUNT_DEBOUNCE_MS) {
      lastOpenAt.set(realDomain, now);
      incrementOpenCount(dateString(now), realDomain, now).catch(console.error);
    }
  }

  logEvent({
    type: 'tabActivated',
    timestamp: now,
    tabId,
    windowId,
    url,
    domain,
    title,
  }).catch(console.error);

  evaluateAndNotify(tabId, url, realDomain);
}

async function evaluateAndNotify(
  tabId: number,
  url: string | undefined,
  domain: string | undefined
): Promise<void> {
  if (!domain || !url || isChromeInternalUrl(url)) {
    await sendAllow(tabId);
    return;
  }

  if (isOverridden(domain)) {
    await sendAllow(tabId);
    return;
  }

  const settings = await getSettings();
  const mode = await getModeById(settings.activeModeId);
  if (!mode) {
    await sendAllow(tabId);
    return;
  }

  const rules = await getAllRules();
  const activeRules = rules.filter((r) => mode.ruleIds.includes(r.id) && r.enabled);
  const stat = await getStat(dateString(Date.now()), domain);
  const usedSeconds = stat?.totalSeconds || 0;

  const blockingRule = findBlockingRule(activeRules, url, domain, usedSeconds);
  if (blockingRule) {
    const message: BlockMessage = {
      type: 'BLOCK',
      rule: blockingRule,
      domain,
      usedSeconds,
      limitSeconds: blockingRule.dailyLimitSeconds,
    };
    sendTabMessage(tabId, message).catch(() => {
      // Tab may not have content script yet
    });
    await logEvent({ type: 'block', timestamp: Date.now(), tabId, url, domain });
    await debug({
      type: 'block',
      timestamp: Date.now(),
      tabId,
      url,
      domain,
      details: `rule "${blockingRule.name}" used ${formatDuration(usedSeconds)} / ${blockingRule.dailyLimitSeconds ? formatDuration(blockingRule.dailyLimitSeconds) : 'no limit'}`,
    });
  } else {
    await sendAllow(tabId);
  }
}

async function sendAllow(tabId: number): Promise<void> {
  const message: AllowMessage = { type: 'ALLOW' };
  sendTabMessage(tabId, message).catch(() => {
    // ignore
  });
}

export async function handleAlarm(alarm: chrome.alarms.Alarm): Promise<void> {
  if (alarm.name === 'cordon-sync') {
    const now = Date.now();
    if (state.activeSession) {
      await finalizeSession(state.activeSession, now);
      state.activeSession.startedAt = now;
      await debug({
        type: 'recordFlushed',
        timestamp: now,
        tabId: state.activeSession.tabId,
        windowId: state.activeSession.windowId,
        url: state.activeSession.url,
        domain: state.activeSession.domain,
        details: 'alarm sync, session resumed',
      });
    }
  } else if (alarm.name === 'cordon-cleanup') {
    const cutoff = Date.now() - 90 * 24 * 60 * 60 * 1000; // 90 days
    const { cleanupEventsBefore } = await import('../db/events');
    await cleanupEventsBefore(cutoff);
    await updateSettings({ lastCleanupAt: Date.now() });
  }
}

export function setupAlarms(): void {
  chrome.alarms.get('cordon-sync', (alarm) => {
    if (!alarm) {
      chrome.alarms.create('cordon-sync', { periodInMinutes: AGGREGATION_INTERVAL_MINUTES });
    }
  });
  chrome.alarms.get('cordon-cleanup', (alarm) => {
    if (!alarm) {
      chrome.alarms.create('cordon-cleanup', { periodInMinutes: 60 * 24 });
    }
  });
}

export async function getCurrentStatus() {
  const settings = await getSettings();
  const activeMode = await getModeById(settings.activeModeId);
  const today = dateString(Date.now());
  const { getTopDomains, getStat } = await import('../db/stats');
  const todayStats = await getTopDomains(today, 10);
  const session = state.activeSession;
  const currentStat = session ? await getStat(today, session.domain) : undefined;

  return {
    activeMode,
    activeDomain: session?.domain,
    activeTabId: session?.tabId,
    blockedDomain: undefined as string | undefined,
    todayStats,
    debugEnabled: settings.debugEnabled,
    activeSession: session
      ? {
          url: session.url,
          domain: session.domain,
          startedAt: session.startedAt,
          elapsedSeconds: Math.floor((Date.now() - session.startedAt) / 1000),
          todaySeconds: currentStat?.totalSeconds || 0,
        }
      : undefined,
  };
}

export async function getDebugState() {
  const settings = await getSettings();
  const today = dateString(Date.now());
  const { getStat } = await import('../db/stats');
  const session = state.activeSession;
  const currentStat = session ? await getStat(today, session.domain) : undefined;

  return {
    debugEnabled: settings.debugEnabled,
    activeSession: session
      ? {
          tabId: session.tabId,
          windowId: session.windowId,
          url: session.url,
          domain: session.domain,
          startedAt: session.startedAt,
          elapsedSeconds: Math.floor((Date.now() - session.startedAt) / 1000),
          todaySeconds: currentStat?.totalSeconds || 0,
        }
      : null,
    idleState: state.idleState,
    focusedWindowId: state.focusedWindowId,
  };
}

export async function getDebugEventLogs(limit = 100) {
  return await getDebugEvents(limit);
}

export async function setDebugEnabled(enabled: boolean): Promise<void> {
  await updateSettings({ debugEnabled: enabled });
  await logDebugEvent({
    type: 'debugToggled',
    timestamp: Date.now(),
    details: enabled ? 'debug enabled' : 'debug disabled',
  }).catch(() => {
    // ignore
  });
}

export { clearDebugEvents };

export async function switchMode(modeId: string): Promise<void> {
  const { setActiveMode, getModeById } = await import('../db/modes');
  const mode = await getModeById(modeId);
  if (!mode) return;

  await setActiveMode(modeId);
  await updateSettings({ activeModeId: modeId });

  // Re-evaluate active tab
  if (state.activeSession) {
    const { tabId, url, domain } = state.activeSession;
    await evaluateAndNotify(tabId, url, domain);
  }
}

export async function handleIdleStateChanged(newState: chrome.idle.IdleState): Promise<void> {
  const previousState = state.idleState;
  state.idleState = newState;
  const now = Date.now();

  await debug({
    type: 'idle',
    timestamp: now,
    details: `${previousState} -> ${newState}`,
  });

  if (newState !== 'active') {
    if (state.activeSession) {
      await finalizeSession(state.activeSession, now);
      state.activeSession = null;
    }
  } else if (state.focusedWindowId) {
    try {
      const [activeTab] = await chrome.tabs.query({ active: true, windowId: state.focusedWindowId });
      if (activeTab) {
        await startSession(activeTab.id, activeTab.windowId, activeTab.url, activeTab.title);
      }
    } catch {
      // ignore
    }
  }
}

export async function applyOverride(tabId: number, minutes: number): Promise<void> {
  if (!state.activeSession || state.activeSession.tabId !== tabId) {
    try {
      const tab = await chrome.tabs.get(tabId);
      const domain = getDomain(tab.url);
      if (domain) setOverride(domain, minutes);
    } catch {
      // ignore
    }
    return;
  }

  const { domain } = state.activeSession;
  if (domain) {
    setOverride(domain, minutes);
    await logEvent({
      type: 'allowOverride',
      timestamp: Date.now(),
      tabId,
      url: state.activeSession.url,
      domain,
    });
    await debug({
      type: 'allowOverride',
      timestamp: Date.now(),
      tabId,
      url: state.activeSession.url,
      domain,
      details: `+${minutes} minutes`,
    });
    await sendAllow(tabId);
  }
}

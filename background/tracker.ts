import {
  db,
  logEvent,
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

function finalizeSession(session: ActiveSession, until: number): void {
  if (!session || until <= session.startedAt) return;
  const seconds = Math.floor((until - session.startedAt) / 1000);
  if (seconds <= 0) return;

  const date = dateString(session.startedAt);
  addSeconds(date, session.domain, seconds, until).catch(console.error);
}

export async function handleTabActivated(activeInfo: chrome.tabs.TabActiveInfo): Promise<void> {
  const { tabId, windowId } = activeInfo;

  if (state.activeSession) {
    finalizeSession(state.activeSession, Date.now());
  }

  try {
    const tab = await chrome.tabs.get(tabId);
    startSession(tabId, windowId, tab.url, tab.title);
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

  if (changeInfo.url && state.activeSession && state.activeSession.tabId === tabId) {
    finalizeSession(state.activeSession, Date.now());
    startSession(tabId, tab.windowId ?? state.activeSession.windowId, tab.url, tab.title);
  } else if (changeInfo.status === 'complete' && tab.active) {
    await ensureSession(tab);
  }
}

export async function handleWindowFocusChanged(windowId: number): Promise<void> {
  state.focusedWindowId = windowId === chrome.windows.WINDOW_ID_NONE ? null : windowId;

  if (windowId === chrome.windows.WINDOW_ID_NONE) {
    if (state.activeSession) {
      finalizeSession(state.activeSession, Date.now());
      state.activeSession = null;
    }
    return;
  }

  try {
    const [activeTab] = await chrome.tabs.query({ active: true, windowId });
    if (activeTab) {
      if (state.activeSession) {
        finalizeSession(state.activeSession, Date.now());
      }
      startSession(activeTab.id!, activeTab.windowId!, activeTab.url, activeTab.title);
    }
  } catch {
    // ignore
  }
}

export async function handleTabRemoved(tabId: number): Promise<void> {
  if (state.activeSession && state.activeSession.tabId === tabId) {
    finalizeSession(state.activeSession, Date.now());
    state.activeSession = null;
  }
  await logEvent({ type: 'tabRemoved', timestamp: Date.now(), tabId });
}

async function ensureSession(tab: chrome.tabs.Tab): Promise<void> {
  if (!tab.id || !tab.url) return;
  if (state.activeSession && state.activeSession.tabId === tab.id) return;

  if (state.activeSession) {
    finalizeSession(state.activeSession, Date.now());
  }
  startSession(tab.id, tab.windowId ?? 0, tab.url, tab.title);
}

function startSession(
  tabId: number,
  windowId: number,
  url: string | undefined,
  title: string | undefined
): void {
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
    if (state.activeSession) {
      const now = Date.now();
      finalizeSession(state.activeSession, now);
      state.activeSession.startedAt = now;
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
  const { getTopDomains } = await import('../db/stats');
  const todayStats = await getTopDomains(today, 10);

  return {
    activeMode,
    activeDomain: state.activeSession?.domain,
    activeTabId: state.activeSession?.tabId,
    blockedDomain: undefined as string | undefined,
    todayStats,
  };
}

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
    await sendAllow(tabId);
  }
}

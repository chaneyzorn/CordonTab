import {
  db,
  logEvent,
  logDebugEvent,
  addSeconds,
  incrementOpenCount,
  getStat,
  getAllRules,
  getModeById,
  getSettings,
  updateSettings,
  getAllModes,
  saveMode,
  saveRule,
  getDebugEvents,
  getDebugEventsAfterId,
  clearDebugEvents,
  hasActiveOverride,
  createOverride,
  cleanupExpiredOverrides,
  deleteOverridesForDomain,
  getActiveOverride,
  deleteOverride,
  deleteEmptyDomainStats,
} from '../db';
import { state } from './state';
import type { ActiveSession } from './state';
import type { Rule } from '../db/types';
import { getDomain, getDomainLabel, isChromeInternalUrl } from '../utils/domain';
import { dateString, formatDuration } from '../utils/time';
import { findBlockingRule, findBlockingResult, matchesPattern } from '../utils/matcher';
import { PRESET_MODES, PRESET_RULES } from '../utils/constants';
import { sendTabMessage } from '../utils/messaging';
import type { BlockMessage, AllowMessage } from '../utils/messaging';

const AGGREGATION_INTERVAL_MINUTES = 1;

let lastAlarmName: string | null = null;

async function debug(record: Omit<import('../db/types').DebugEvent, 'id'>): Promise<void> {
  await logDebugEvent(record).catch(() => {
    // ignore
  });
}

export async function initializeDatabase(): Promise<void> {
  const settings = await getSettings();

  // Clean up expired overrides on startup
  await cleanupExpiredOverrides();

  // Remove legacy stats recorded with an empty domain
  await deleteEmptyDomainStats();

  // One-time migration: the legacy 'block' action meant the blurred overlay,
  // which is now its own action type.
  if (!settings.actionsMigrated) {
    const allRules = await getAllRules();
    for (const rule of allRules) {
      if ((rule.action as string) === 'block') {
        await db.rules.update(rule.id, { action: 'overlay' });
      }
    }
    await updateSettings({ actionsMigrated: true });
  }

  // Seed preset rules exactly once. Afterwards they are ordinary rules:
  // user edits are kept and deleted presets are never resurrected.
  if (!settings.presetsSeeded) {
    const existingRules = await getAllRules();
    const existingRuleIds = new Set(existingRules.map((r) => r.id));
    const missingRules = PRESET_RULES.filter((r) => !existingRuleIds.has(r.id));
    if (missingRules.length > 0) {
      await db.rules.bulkAdd(missingRules);
    }
    await updateSettings({ presetsSeeded: true });
  }

  // Preset modes cannot be deleted, so a missing one only occurs on a fresh
  // install or data corruption. Re-add it without touching user modifications.
  const existingModes = await getAllModes();
  const existingModeIds = new Set(existingModes.map((m) => m.id));
  const missingModes = PRESET_MODES.filter((m) => !existingModeIds.has(m.id));
  if (missingModes.length > 0) {
    await db.modes.bulkAdd(missingModes);
  }

  // settings.activeModeId is the single source of truth for the active mode;
  // make sure it points to a mode that actually exists.
  const allModes = await getAllModes();
  if (!allModes.some((m) => m.id === settings.activeModeId)) {
    await updateSettings({ activeModeId: allModes[0]?.id ?? '' });
  }
}

export async function startupTracking(): Promise<void> {
  const now = Date.now();
  const settings = await getSettings();

  await debug({
    type: 'debugToggled',
    timestamp: now,
    details: 'extension startup',
  });

  // Restore focused window so tab activation events can be evaluated right away
  // after an extension reload, even before a windows.onFocusChanged event fires.
  const focusedWindow = await chrome.windows.getLastFocused({ populate: false });
  if (focusedWindow?.id) {
    state.focusedWindowId = focusedWindow.id;
  }

  if (settings.trackBackgroundWindows) {
    const tabs = await getActiveTabsInAllWindows();
    for (const tab of tabs) {
      if (tab.windowId && !state.activeSessions.has(tab.windowId)) {
        await startSession(tab, now);
      }
    }
  } else if (state.focusedWindowId) {
    const tabs = await chrome.tabs.query({ active: true, windowId: state.focusedWindowId });
    if (tabs[0]) await startSession(tabs[0], now);
  }

  await reevaluateActiveTabs();
}

export async function flushAllSessions(reason: string): Promise<void> {
  const now = Date.now();
  await debug({
    type: 'debugToggled',
    timestamp: now,
    details: `extension shutdown: ${reason}`,
  });
  for (const [winId] of state.activeSessions) {
    await stopSessionForWindow(winId, now);
  }
}

async function finalizeSession(session: ActiveSession, until: number): Promise<void> {
  if (!session || until <= session.startedAt) return;
  if (!session.domain) return;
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

async function getFocusedActiveTab(): Promise<chrome.tabs.Tab | undefined> {
  if (!state.focusedWindowId) return undefined;
  const tabs = await chrome.tabs.query({ active: true, windowId: state.focusedWindowId });
  return tabs[0];
}

async function getActiveTabsInAllWindows(): Promise<chrome.tabs.Tab[]> {
  const windows = await chrome.windows.getAll({ populate: false });
  const tabs: chrome.tabs.Tab[] = [];
  for (const window of windows) {
    if (window.id === undefined || window.type !== 'normal') continue;
    const activeTabs = await chrome.tabs.query({ active: true, windowId: window.id });
    if (activeTabs[0]) tabs.push(activeTabs[0]);
  }
  return tabs;
}

async function startSession(tab: chrome.tabs.Tab, now: number): Promise<void> {
  if (!tab.id || !tab.windowId) return;

  const windowId = tab.windowId;
  await stopSessionForWindow(windowId, now);

  const domain = getDomainLabel(tab.url) || '';
  const realDomain = getDomain(tab.url);

  const session: ActiveSession = {
    tabId: tab.id,
    windowId,
    url: tab.url || '',
    domain,
    startedAt: now,
  };
  state.activeSessions.set(windowId, session);

  await debug({
    type: 'sessionStarted',
    timestamp: now,
    tabId: tab.id,
    windowId,
    url: tab.url,
    domain,
    title: tab.title,
    details: domain ? `tracking ${domain}` : 'no trackable domain',
  });

  if (domain) {
    const lastCounted = state.countedTabs.get(tab.id);
    if (lastCounted !== domain) {
      state.countedTabs.set(tab.id, domain);
      incrementOpenCount(dateString(now), domain, now).catch(console.error);
      await debug({
        type: 'recordFlushed',
        timestamp: now,
        tabId: tab.id,
        windowId,
        url: tab.url,
        domain,
        details: `open count incremented${lastCounted ? ` (was ${lastCounted})` : ''}`,
      });
    }
  }

  logEvent({
    type: 'tabActivated',
    timestamp: now,
    tabId: tab.id,
    windowId,
    url: tab.url,
    domain,
    title: tab.title,
  }).catch(console.error);

  evaluateAndNotify(tab.id, tab.url, realDomain);
}

async function stopSessionForWindow(windowId: number, now: number): Promise<void> {
  const session = state.activeSessions.get(windowId);
  if (!session) return;
  await finalizeSession(session, now);
  state.activeSessions.delete(windowId);
}

async function syncSessionForWindow(windowId: number, now: number): Promise<void> {
  const session = state.activeSessions.get(windowId);
  if (!session) return;
  await finalizeSession(session, now);
  session.startedAt = now;
  await debug({
    type: 'recordFlushed',
    timestamp: now,
    tabId: session.tabId,
    windowId: session.windowId,
    url: session.url,
    domain: session.domain,
    details: 'alarm sync, session resumed',
  });
}

async function shouldTrackWindow(windowId: number, trackBackground: boolean): Promise<boolean> {
  if (trackBackground) return true;
  return windowId === state.focusedWindowId;
}

export async function handleTabActivated(activeInfo: chrome.tabs.TabActiveInfo): Promise<void> {
  const { tabId, windowId } = activeInfo;
  const now = Date.now();
  const settings = await getSettings();

  // A tab activation implies its window is focused; restore the value after reload.
  if (state.focusedWindowId === null) {
    state.focusedWindowId = windowId;
  }

  if (!(await shouldTrackWindow(windowId, settings.trackBackgroundWindows))) {
    await stopSessionForWindow(windowId, now);
    return;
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
    await startSession(tab, now);
  } catch {
    await stopSessionForWindow(windowId, now);
  }

  await reevaluateActiveTabs();
}

export async function handleTabUpdated(
  tabId: number,
  changeInfo: chrome.tabs.TabChangeInfo,
  tab: chrome.tabs.Tab
): Promise<void> {
  if (!tab.active || !tab.windowId) return;
  const windowId = tab.windowId;
  const settings = await getSettings();

  if (!(await shouldTrackWindow(windowId, settings.trackBackgroundWindows))) return;

  const now = Date.now();
  const session = state.activeSessions.get(windowId);

  if (changeInfo.url) {
    await debug({
      type: 'tabUpdated',
      timestamp: now,
      tabId,
      windowId,
      url: tab.url,
      domain: getDomainLabel(tab.url) || '',
      title: tab.title,
      details: session?.tabId === tabId ? 'active tab url changed' : 'active tab updated',
    });
    if (session && session.tabId === tabId) {
      await stopSessionForWindow(windowId, now);
      await startSession(tab, now);
    }
  } else if (changeInfo.status === 'complete') {
    await debug({
      type: 'tabUpdated',
      timestamp: now,
      tabId,
      windowId,
      url: tab.url,
      domain: getDomainLabel(tab.url) || '',
      title: tab.title,
      details: 'active tab load complete',
    });
    if (!session || session.tabId !== tabId) {
      await startSession(tab, now);
    }
  }

  await reevaluateActiveTabs();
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

  const settings = await getSettings();

  if (windowId === chrome.windows.WINDOW_ID_NONE) {
    if (!settings.trackBackgroundWindows) {
      for (const [winId] of state.activeSessions) {
        await stopSessionForWindow(winId, now);
      }
    }
    await reevaluateActiveTabs();
    return;
  }

  if (!settings.trackBackgroundWindows) {
    for (const [winId] of state.activeSessions) {
      if (winId !== windowId) {
        await stopSessionForWindow(winId, now);
      }
    }
    if (!state.activeSessions.has(windowId)) {
      const tabs = await chrome.tabs.query({ active: true, windowId });
      if (tabs[0]) await startSession(tabs[0], now);
    }
  } else {
    if (!state.activeSessions.has(windowId)) {
      const tabs = await chrome.tabs.query({ active: true, windowId });
      if (tabs[0]) await startSession(tabs[0], now);
    }
  }

  await reevaluateActiveTabs();
}

export async function handleTabRemoved(tabId: number, removeInfo?: chrome.tabs.TabRemoveInfo): Promise<void> {
  const now = Date.now();
  const windowId = removeInfo?.windowId;

  if (windowId) {
    const session = state.activeSessions.get(windowId);
    if (session && session.tabId === tabId) {
      await stopSessionForWindow(windowId, now);
    }
  } else {
    for (const [winId, session] of state.activeSessions) {
      if (session.tabId === tabId) {
        await stopSessionForWindow(winId, now);
        break;
      }
    }
  }

  state.countedTabs.delete(tabId);
  state.blockedTabs.delete(tabId);
  state.recentRedirects.delete(tabId);
  state.delayPasses.delete(tabId);

  await debug({
    type: 'tabRemoved',
    timestamp: now,
    tabId,
    windowId,
    details: 'tab removed',
  });
  await logEvent({ type: 'tabRemoved', timestamp: now, tabId });
}

interface UrlEvaluation {
  modeName: string;
  result: import('../utils/matcher').MatchResult;
  usedSeconds: number;
}

// Shared pre-load evaluation used both by navigation interception
// (block/redirect) and by content-script tab evaluation (overlay/warn/delay).
async function evaluateUrl(url: string, domain: string): Promise<UrlEvaluation | undefined> {
  const settings = await getSettings();
  const mode = await getModeById(settings.activeModeId);
  if (!mode) return undefined;

  if (await hasActiveOverride(domain, mode.id)) return undefined;

  const rules = await getAllRules();
  const activeRules = rules.filter((r) => mode.ruleIds.includes(r.id) && r.enabled);
  const stat = await getStat(dateString(Date.now()), domain);
  const usedSeconds = stat?.totalSeconds || 0;

  const result = findBlockingResult(activeRules, url, domain, usedSeconds);
  if (!result?.rule) return undefined;

  return { modeName: mode.name, result, usedSeconds };
}

function buildBlockedPageUrl(from: string, domain: string, rule: Rule, modeName: string, reason: string, usedSeconds: number): string {
  const params = new URLSearchParams({ from, domain, rule: rule.name, mode: modeName, reason });
  params.set('used', String(Math.round(usedSeconds)));
  if (rule.dailyLimitSeconds) params.set('limit', String(rule.dailyLimitSeconds));
  if (rule.allowOverride === false) params.set('noOverride', '1');
  return chrome.runtime.getURL(`blocked.html?${params.toString()}`);
}

function buildDelayPageUrl(from: string, domain: string, rule: Rule, modeName: string, usedSeconds: number): string {
  const params = new URLSearchParams({ from, domain, rule: rule.name, mode: modeName });
  params.set('seconds', String(rule.delaySeconds || 10));
  params.set('used', String(Math.round(usedSeconds)));
  if (rule.dailyLimitSeconds) params.set('limit', String(rule.dailyLimitSeconds));
  return chrome.runtime.getURL(`delay.html?${params.toString()}`);
}

// Records a one-shot pass so the navigation back from the delay gate to the
// original URL is not intercepted again.
export function grantDelayPass(tabId: number, url: string): void {
  state.delayPasses.set(tabId, { url, at: Date.now() });
}

// Intercepts navigations before any bytes are fetched. 'block', 'redirect' and
// 'delay' actions are enforced here so the original page never loads.
export async function handleBeforeNavigate(tabId: number, url: string): Promise<void> {
  if (!/^https?:\/\//.test(url)) return;
  const domain = getDomain(url);
  if (!domain) return;

  const evaluated = await evaluateUrl(url, domain);
  if (!evaluated) return;

  const rule = evaluated.result.rule!;
  if (rule.action === 'warn' || rule.action === 'overlay') return;

  let target: string;
  if (rule.action === 'delay') {
    const pass = state.delayPasses.get(tabId);
    if (pass && pass.url === url && Date.now() - pass.at < 15000) {
      state.delayPasses.delete(tabId);
      return;
    }
    target = buildDelayPageUrl(url, domain, rule, evaluated.modeName, evaluated.usedSeconds);
  } else if (rule.action === 'redirect' && rule.redirectUrl) {
    // Loop guards: never redirect onto the URL being navigated to, and never
    // bounce a tab to the same target twice within a short window.
    if (url === rule.redirectUrl) return;
    const recent = state.recentRedirects.get(tabId);
    if (recent && recent.url === rule.redirectUrl && Date.now() - recent.at < 3000) return;
    state.recentRedirects.set(tabId, { url: rule.redirectUrl, at: Date.now() });
    target = rule.redirectUrl;
  } else {
    target = buildBlockedPageUrl(url, domain, rule, evaluated.modeName, evaluated.result.reason ?? 'schedule', evaluated.usedSeconds);
  }

  await chrome.tabs.update(tabId, { url: target }).catch(() => {});
  state.blockedTabs.set(tabId, rule.id);
  await logEvent({ type: 'block', timestamp: Date.now(), tabId, url, domain });
  await debug({
    type: 'block',
    timestamp: Date.now(),
    tabId,
    url,
    domain,
    details: `rule "${rule.name}" enforced at navigation (${rule.action})`,
  });
}

export async function evaluateAndNotify(
  tabId: number,
  url: string | undefined,
  domain: string | undefined
): Promise<Rule | undefined> {
  if (!domain || !url || isChromeInternalUrl(url)) {
    await sendAllow(tabId);
    return undefined;
  }

  const evaluated = await evaluateUrl(url, domain);
  const blockingRule = evaluated?.result.rule;
  if (evaluated && blockingRule) {
    // delay is entry friction enforced at navigation time only; once the user
    // is past the gate, periodic re-evaluation must not re-gate them.
    if (blockingRule.action === 'delay') {
      await sendAllow(tabId);
      return undefined;
    }
    // block/redirect are enforced at navigation time; if such a rule matches
    // here (e.g. SPA in-page navigation), hard-redirect the tab instead of
    // showing in-page UI.
    if (blockingRule.action === 'block' || blockingRule.action === 'redirect') {
      await handleBeforeNavigate(tabId, url);
      return blockingRule;
    }
    const message: BlockMessage = {
      type: 'BLOCK',
      rule: blockingRule,
      domain,
      usedSeconds: evaluated.usedSeconds,
      limitSeconds: blockingRule.dailyLimitSeconds,
      modeName: evaluated.modeName,
      reason: evaluated.result.reason ?? 'schedule',
      delaySeconds: blockingRule.delaySeconds,
      allowOverride: blockingRule.allowOverride,
    };
    sendTabMessage(tabId, message).catch(() => {
      // Tab may not have content script yet
    });
    if (state.blockedTabs.get(tabId) !== blockingRule.id) {
      state.blockedTabs.set(tabId, blockingRule.id);
      await logEvent({ type: 'block', timestamp: Date.now(), tabId, url, domain });
      await debug({
        type: 'block',
        timestamp: Date.now(),
        tabId,
        url,
        domain,
        details: `rule "${blockingRule.name}" used ${formatDuration(evaluated.usedSeconds)} / ${blockingRule.dailyLimitSeconds ? formatDuration(blockingRule.dailyLimitSeconds) : 'no limit'}`,
      });
    }
    return blockingRule;
  } else {
    await sendAllow(tabId);
    return undefined;
  }
}

async function sendAllow(tabId: number): Promise<void> {
  state.blockedTabs.delete(tabId);
  const message: AllowMessage = { type: 'ALLOW' };
  sendTabMessage(tabId, message).catch(() => {
    // ignore
  });
}

export async function handleAlarm(alarm: chrome.alarms.Alarm): Promise<void> {
  if (alarm.name === 'cordon-sync') {
    const now = Date.now();
    for (const [winId] of state.activeSessions) {
      await syncSessionForWindow(winId, now);
    }

    const settings = await getSettings();
    if (settings.trackBackgroundWindows) {
      const tabs = await getActiveTabsInAllWindows();
      for (const tab of tabs) {
        if (tab.windowId && !state.activeSessions.has(tab.windowId)) {
          await startSession(tab, now);
        }
      }
    } else if (state.focusedWindowId && !state.activeSessions.has(state.focusedWindowId)) {
      const tab = await getFocusedActiveTab();
      if (tab) await startSession(tab, now);
    }

    // Re-evaluate active tabs periodically so time limits and override expirations
    // are enforced on the currently tracked tab(s).
    await reevaluateActiveTabs();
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

async function buildSessionList(today: string) {
  const { getStat } = await import('../db/stats');
  const now = Date.now();
  const sessions = [];
  for (const session of state.activeSessions.values()) {
    const currentStat = await getStat(today, session.domain);
    sessions.push({
      tabId: session.tabId,
      windowId: session.windowId,
      url: session.url,
      domain: session.domain,
      startedAt: session.startedAt,
      elapsedSeconds: Math.floor((now - session.startedAt) / 1000),
      todaySeconds: currentStat?.totalSeconds || 0,
      isFocused: session.windowId === state.focusedWindowId,
    });
  }
  sessions.sort((a, b) => a.windowId - b.windowId);
  return sessions;
}

export async function getCurrentStatus() {
  const settings = await getSettings();
  const activeMode = await getModeById(settings.activeModeId);
  const today = dateString(Date.now());
  const { getTopDomains, getStat } = await import('../db/stats');
  const todayStats = await getTopDomains(today, 10);

  const sessions = await buildSessionList(today);

  const focusedSession = state.focusedWindowId ? state.activeSessions.get(state.focusedWindowId) : undefined;
  const focusedStat = focusedSession ? await getStat(today, focusedSession.domain) : undefined;

  const currentSite = await getCurrentSiteStatus(activeMode);

  return {
    activeMode,
    activeDomain: focusedSession?.domain,
    activeTabId: focusedSession?.tabId,
    blockedDomain: currentSite?.isBlocked ? currentSite.domain : undefined,
    currentSite,
    todayStats,
    debugEnabled: settings.debugEnabled,
    trackBackgroundWindows: settings.trackBackgroundWindows,
    activeSession: focusedSession
      ? {
          url: focusedSession.url,
          domain: focusedSession.domain,
          startedAt: focusedSession.startedAt,
          elapsedSeconds: Math.floor((Date.now() - focusedSession.startedAt) / 1000),
          todaySeconds: focusedStat?.totalSeconds || 0,
        }
      : undefined,
    activeSessions: sessions,
  };
}

export async function updateActionIcon(): Promise<void> {
  try {
    const settings = await getSettings();
    const mode = await getModeById(settings.activeModeId);
    const currentSite = await getCurrentSiteStatus(mode);

    let badgeText = '';
    let badgeColor = '';
    let statusText = '';

    if (!currentSite) {
      statusText = chrome.i18n.getMessage('statusNoActiveSite') || 'No active site';
    } else if (currentSite.isInternal) {
      statusText = chrome.i18n.getMessage('siteInternal') || 'Internal page';
    } else if (currentSite.hasOverride) {
      badgeText = ' ';
      badgeColor = '#F59E0B';
      statusText = chrome.i18n.getMessage('siteOverridden') || 'Temporarily allowed';
    } else if (currentSite.isBlocked) {
      badgeText = ' ';
      badgeColor = '#EF4444';
      statusText = chrome.i18n.getMessage('siteBlocked') || 'Blocked';
    } else {
      statusText = chrome.i18n.getMessage('siteAllowed') || 'Allowed';
    }

    const modeName = mode ? chrome.i18n.getMessage(mode.name) || mode.name : '';
    const domain = currentSite?.domain || '';

    chrome.action.setBadgeText({ text: badgeText });
    if (badgeColor) {
      chrome.action.setBadgeBackgroundColor({ color: badgeColor });
    }

    const titleParts = ['CordonTab'];
    if (modeName) titleParts.push(modeName);
    if (domain) titleParts.push(domain);
    titleParts.push(statusText);
    chrome.action.setTitle({ title: titleParts.join(' - ') });
  } catch {
    // Ignore icon update errors
  }
}

async function getCurrentSiteStatus(activeMode: import('../db/types').Mode | undefined) {
  const focusedWindow = state.focusedWindowId;
  if (!focusedWindow) return undefined;

  const tabs = await chrome.tabs.query({ active: true, windowId: focusedWindow });
  const tab = tabs[0];
  if (!tab?.id || !tab.url) return undefined;

  // Always label internal / special URLs so the popup can show them.
  // getDomain() unwraps blob:/filesystem: URLs, so those resolve to their origin.
  if (isChromeInternalUrl(tab.url) || !getDomain(tab.url)) {
    return {
      domain: getDomainLabel(tab.url) || 'other',
      url: tab.url,
      tabId: tab.id,
      isBlocked: false,
      hasOverride: false,
      isInternal: true,
    };
  }

  const domain = getDomain(tab.url);
  if (!domain) return undefined;

  const override = activeMode ? await getActiveOverride(domain, activeMode.id) : undefined;
  const hasOverride = !!override;

  let blockingRule: import('../db/types').Rule | undefined;
  if (activeMode && !hasOverride) {
    const rules = await getAllRules();
    const activeRules = rules.filter((r) => activeMode.ruleIds.includes(r.id) && r.enabled);
    const stat = await getStat(dateString(Date.now()), domain);
    const usedSeconds = stat?.totalSeconds || 0;
    blockingRule = findBlockingRule(activeRules, tab.url, domain, usedSeconds);
  }

  return {
    domain,
    url: tab.url,
    tabId: tab.id,
    isBlocked: !!blockingRule,
    blockingRule,
    hasOverride,
    overrideExpiresAt: override?.expiresAt,
    isInternal: false,
  };
}

export async function getDebugState() {
  const settings = await getSettings();
  const today = dateString(Date.now());

  const sessions = await buildSessionList(today);

  return {
    debugEnabled: settings.debugEnabled,
    trackBackgroundWindows: settings.trackBackgroundWindows,
    debugEventsGeneration: settings.debugEventsGeneration,
    activeSession: sessions[0] ?? null,
    activeSessions: sessions,
    activeSessionCount: sessions.length,
    idleState: state.idleState,
    focusedWindowId: state.focusedWindowId,
  };
}

export async function getDebugEventLogs(limit = 100, afterId?: number) {
  if (afterId !== undefined && afterId > 0) {
    return await getDebugEventsAfterId(afterId, limit);
  }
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

export async function setTrackBackgroundWindows(enabled: boolean): Promise<void> {
  await updateSettings({ trackBackgroundWindows: enabled });
  const now = Date.now();
  if (!enabled) {
    for (const [winId] of state.activeSessions) {
      if (winId !== state.focusedWindowId) {
        await stopSessionForWindow(winId, now);
      }
    }
  } else {
    const tabs = await getActiveTabsInAllWindows();
    for (const tab of tabs) {
      if (tab.windowId && !state.activeSessions.has(tab.windowId)) {
        await startSession(tab, now);
      }
    }
  }
  await debug({
    type: 'debugToggled',
    timestamp: Date.now(),
    details: enabled ? 'background tracking enabled' : 'background tracking disabled',
  });

  await reevaluateActiveTabs();
}

export async function switchMode(modeId: string): Promise<void> {
  const { getModeById } = await import('../db/modes');
  const mode = await getModeById(modeId);
  if (!mode) return;

  await updateSettings({ activeModeId: modeId });

  // Clean up expired overrides when switching modes
  await cleanupExpiredOverrides();

  await reevaluateActiveTabs();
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
    for (const [winId] of state.activeSessions) {
      await stopSessionForWindow(winId, now);
    }
    await reevaluateActiveTabs();
    return;
  }

  const settings = await getSettings();
  if (settings.trackBackgroundWindows) {
    const tabs = await getActiveTabsInAllWindows();
    for (const tab of tabs) {
      if (tab.windowId && !state.activeSessions.has(tab.windowId)) {
        await startSession(tab, now);
      }
    }
  } else if (state.focusedWindowId) {
    const tab = await getFocusedActiveTab();
    if (tab) await startSession(tab, now);
  }

  await reevaluateActiveTabs();
}

export async function applyOverride(tabId: number, minutes: number): Promise<void> {
  const settings = await getSettings();
  const mode = await getModeById(settings.activeModeId);
  if (!mode) return;

  let session: ActiveSession | undefined;
  for (const s of state.activeSessions.values()) {
    if (s.tabId === tabId) {
      session = s;
      break;
    }
  }

  let domain: string | undefined;
  let url: string | undefined;

  if (session) {
    domain = getDomain(session.url);
    url = session.url;
  } else {
    try {
      const tab = await chrome.tabs.get(tabId);
      domain = getDomain(tab.url);
      url = tab.url;
    } catch {
      // ignore
    }
  }

  if (domain) {
    await createOverride(domain, mode.id, minutes * 60, url);
    await logEvent({
      type: 'allowOverride',
      timestamp: Date.now(),
      tabId,
      url,
      domain,
    });
    await debug({
      type: 'allowOverride',
      timestamp: Date.now(),
      tabId,
      url,
      domain,
      details: `+${minutes} minutes`,
    });
  }

  await reevaluateActiveTabs();
}

export async function quickBlockDomain(domain: string): Promise<void> {
  const settings = await getSettings();
  const mode = await getModeById(settings.activeModeId);
  if (!mode || !domain) return;

  const rules = await getAllRules();

  // Look for any existing enabled blocking-type rule matching this domain, even
  // if it was previously removed from the current mode. Reusing it avoids duplicates.
  const existingRule = rules.find(
    (r) =>
      r.enabled &&
      r.action !== 'warn' &&
      r.action !== 'delay' &&
      r.matchType === 'domain' &&
      r.pattern.toLowerCase() === domain.toLowerCase()
  );

  if (existingRule) {
    if (mode.ruleIds.includes(existingRule.id)) {
      // Already blocked in current mode
      await reevaluateActiveTabs();
      return;
    }

    // Reuse existing rule by adding it back to the current mode
    mode.ruleIds.push(existingRule.id);
    await saveMode(mode);

    await debug({
      type: 'debugToggled',
      timestamp: Date.now(),
      domain,
      details: `existing block rule reused in mode "${mode.name}"`,
    });
  } else {
    // Create new rule and add to current mode
    const ruleId = crypto.randomUUID();
    await saveRule({
      id: ruleId,
      name: `Block ${domain}`,
      enabled: true,
      matchType: 'domain',
      pattern: domain,
      action: 'overlay',
    });

    mode.ruleIds.push(ruleId);
    await saveMode(mode);

    await debug({
      type: 'debugToggled',
      timestamp: Date.now(),
      domain,
      details: `quick block added to mode "${mode.name}"`,
    });
  }

  await reevaluateActiveTabs();
}

export async function quickOverrideDomain(domain: string, seconds: number): Promise<void> {
  const settings = await getSettings();
  const mode = await getModeById(settings.activeModeId);
  if (!mode || !domain) return;

  await createOverride(domain, mode.id, seconds);
  await debug({
    type: 'allowOverride',
    timestamp: Date.now(),
    domain,
    details: `quick override ${seconds}s in mode "${mode.name}"`,
  });

  await reevaluateActiveTabs();
}

export async function cancelOverride(domain: string): Promise<void> {
  const settings = await getSettings();
  const mode = await getModeById(settings.activeModeId);
  if (!mode || !domain) return;

  const override = await getActiveOverride(domain, mode.id);
  if (!override) {
    await reevaluateActiveTabs();
    return;
  }

  await deleteOverride(override.id);
  await debug({
    type: 'debugToggled',
    timestamp: Date.now(),
    domain,
    details: `override cancelled in mode "${mode.name}"`,
  });

  await reevaluateActiveTabs();
}

export async function quickRemoveDomainFromMode(domain: string): Promise<void> {
  const settings = await getSettings();
  const mode = await getModeById(settings.activeModeId);
  if (!mode || !domain) return;

  const rules = await getAllRules();
  const matchingRuleIds = rules
    .filter(
      (r) =>
        r.enabled &&
        mode.ruleIds.includes(r.id) &&
        matchesDomainRule(r.matchType, r.pattern, domain)
    )
    .map((r) => r.id);

  if (matchingRuleIds.length > 0) {
    mode.ruleIds = mode.ruleIds.filter((id) => !matchingRuleIds.includes(id));
    await saveMode(mode);
  }

  // Also clear any active override for this domain so the site is truly allowed
  const override = await getActiveOverride(domain, mode.id);
  if (override) {
    await deleteOverride(override.id);
  }

  await debug({
    type: 'debugToggled',
    timestamp: Date.now(),
    domain,
    details: `rules removed from mode "${mode.name}"${override ? ' and override cleared' : ''}`,
  });

  await reevaluateActiveTabs();
}

function matchesDomainRule(matchType: import('../db/types').MatchType, pattern: string, domain: string): boolean {
  const sampleUrl = `https://${domain}/`;
  return matchesPattern(sampleUrl, domain, matchType, pattern);
}

async function reevaluateActiveTabs(): Promise<void> {
  for (const session of state.activeSessions.values()) {
    await evaluateAndNotify(session.tabId, session.url, getDomain(session.url));
  }
  await updateActionIcon();
}

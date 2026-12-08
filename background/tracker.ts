import {
  db,
  logEvent,
  logDebugEvent,
  debug,
  addSeconds,
  incrementOpenCount,
  getStat,
  getAllRules,
  getModeById,
  getSettings,
  updateSettings,
  getAllModes,
  getDebugEvents,
  getDebugEventsAfterId,
  clearDebugEvents,
  createOverride,
  cleanupExpiredOverrides,
  getActiveOverride,
  getNextOverrideExpiry,
  deleteEmptyDomainStats,
  cleanupStatsBefore,
  addDailyTotalSeconds,
  getDailyTotal,
  cleanupDailyTotalsBefore,
  addHourlyTotalSeconds,
  cleanupHourlyTotalsBefore,
  upsertExtName,
} from '../db';
import { state } from './state';
import type { ActiveSession } from './state';
import { getDomain, getDomainLabel, isChromeInternalUrl } from '../utils/domain';
import { dateString, hourString, sessionElapsedSeconds } from '../utils/time';
import { findBlockingResult, findAllowRule, isCatchAllRule, findDormantBlockingRule } from '../utils/matcher';
import { PRESET_MODES, PRESET_RULES } from '../utils/constants';
import { evaluateAndNotify } from './interception';
import { t } from '../utils/i18n';

const AGGREGATION_INTERVAL_MINUTES = 1;
const IDLE_DETECTION_SECONDS = 60;
// Suspensions shorter than this are bridged on resume (the idle gap counts,
// the session continues); longer ones are cut at the moment of suspension.
const IDLE_BRIDGE_MS = 15 * 60 * 1000;
const SESSIONS_STORAGE_KEY = 'activeSessions';
const COUNTED_TABS_STORAGE_KEY = 'countedTabs';
const DAILY_TICKER_STORAGE_KEY = 'dailyTicker';
// Stats retention: rows older than this are removed by the daily cleanup.
const STATS_RETENTION_DAYS = 400;

// activeSessions lives in the service worker's memory, which Chrome reclaims
// after ~30s idle. Mirror every mutation to chrome.storage.session so a worker
// restart can resume sessions with their original startedAt instead of losing
// the unflushed tail. storage.session survives worker restarts but is cleared
// when the browser exits, which matches the session semantics exactly.
async function persistSessions(): Promise<void> {
  await chrome.storage.session.set({
    [SESSIONS_STORAGE_KEY]: Array.from(state.activeSessions.values()),
  });
}

async function restoreSessions(): Promise<void> {
  const data = await chrome.storage.session.get(SESSIONS_STORAGE_KEY);
  const list = data[SESSIONS_STORAGE_KEY] as ActiveSession[] | undefined;
  if (!list) return;
  for (const session of list) {
    if (session && typeof session.windowId === 'number' && typeof session.startedAt === 'number') {
      // Sessions persisted before the flushedAt field existed.
      session.flushedAt ??= session.startedAt;
      state.activeSessions.set(session.windowId, session);
    }
  }
}

// countedTabs guards open-count against double counting; without persistence a
// worker restart would forget what each tab already counted and inflate the
// open count on the next startSession.
async function persistCountedTabs(): Promise<void> {
  await chrome.storage.session.set({
    [COUNTED_TABS_STORAGE_KEY]: Array.from(state.countedTabs.entries()),
  });
}

async function restoreCountedTabs(): Promise<void> {
  const data = await chrome.storage.session.get(COUNTED_TABS_STORAGE_KEY);
  const list = data[COUNTED_TABS_STORAGE_KEY] as [number, string][] | undefined;
  if (!list) return;
  for (const [tabId, domain] of list) {
    if (typeof tabId === 'number' && typeof domain === 'string') {
      state.countedTabs.set(tabId, domain);
    }
  }
}

// The wall-clock ticker mirrors activeSessions into chrome.storage.session for
// the same reason: a worker restart must not lose the unaccounted span.
async function persistDailyTicker(): Promise<void> {
  await chrome.storage.session.set({
    [DAILY_TICKER_STORAGE_KEY]: { cursor: state.dailyCursor },
  });
}

async function restoreDailyTicker(): Promise<void> {
  const data = await chrome.storage.session.get(DAILY_TICKER_STORAGE_KEY);
  const saved = data[DAILY_TICKER_STORAGE_KEY] as { cursor?: number } | undefined;
  state.dailyCursor = typeof saved?.cursor === 'number' ? saved.cursor : null;
}

// Splits the accounted span at hour boundaries and books each piece into both
// the daily and the hourly total. Splitting keeps the daily attribution exact
// across midnight, not just the hourly one.
async function settleDailyTicker(now: number): Promise<void> {
  if (state.dailyCursor === null) return;
  let spanStart = state.dailyCursor;
  state.dailyCursor = now;
  while (spanStart < now) {
    const nextHour = new Date(spanStart);
    nextHour.setMinutes(60, 0, 0);
    const segEnd = Math.min(nextHour.getTime(), now);
    const seconds = Math.floor((segEnd - spanStart) / 1000);
    if (seconds > 0) {
      await addDailyTotalSeconds(dateString(spanStart), seconds).catch(console.error);
      await addHourlyTotalSeconds(hourString(spanStart), seconds).catch(console.error);
    }
    spanStart = segEnd;
  }
  await persistDailyTicker();
}

function dailyTickerShouldRun(): boolean {
  for (const session of state.activeSessions.values()) {
    if (!session.suspendedAt) return true;
  }
  return false;
}

// Reconciles the ticker with the current session set after every mutation.
// resumeFrom backdates a fresh cursor to the idle-suspension moment when the
// sessions bridged that gap, so the daily total counts exactly what the
// per-domain stats will count.
async function syncDailyTicker(now: number, resumeFrom?: number): Promise<void> {
  if (dailyTickerShouldRun()) {
    state.dailyCursor ??= resumeFrom ?? now;
    await settleDailyTicker(now);
  } else {
    await settleDailyTicker(now);
    if (state.dailyCursor !== null) {
      state.dailyCursor = null;
      await persistDailyTicker();
    }
  }
}

export async function initializeDatabase(): Promise<void> {
  const settings = await getSettings();

  // Clean up expired overrides on startup
  await cleanupExpiredOverrides();
  await scheduleOverrideExpiryAlarm();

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

  // Preset modes cannot be deleted. A missing one belongs to a fresh install,
  // a newly introduced preset, or data corruption; restore it with its starter
  // rules. Rules deleted from a mode that still exists are never resurrected.
  const existingModes = await getAllModes();
  const existingModeIds = new Set(existingModes.map((m) => m.id));
  const missingModes = PRESET_MODES.filter((m) => !existingModeIds.has(m.id));
  if (missingModes.length > 0) {
    await db.modes.bulkAdd(missingModes);
    const missingModeIds = new Set(missingModes.map((m) => m.id));
    const existingRules = await getAllRules();
    const existingRuleIds = new Set(existingRules.map((r) => r.id));
    const missingModeRules = PRESET_RULES.filter((r) => missingModeIds.has(r.modeId) && !existingRuleIds.has(r.id));
    if (missingModeRules.length > 0) {
      await db.rules.bulkAdd(missingModeRules);
    }
  }

  // One-time migration: rules become exclusive sub-resources of a single mode.
  // Legacy mode.ruleIds references are resolved in mode order: the first mode
  // keeps the original rule, later modes referencing the same rule get a copy
  // with a derived id. Rules not referenced by any mode were not being
  // enforced; they are parked on the active mode, disabled, so they stay
  // visible without changing behavior.
  if (!settings.rulesOwnedMigrated) {
    const allRules = await getAllRules();
    const allModes = await getAllModes();
    const claimed = new Set<string>();
    type LegacyMode = (typeof allModes)[number] & { ruleIds?: string[] };
    for (const mode of allModes) {
      const legacyIds = (mode as LegacyMode).ruleIds ?? [];
      for (const ruleId of legacyIds) {
        const rule = allRules.find((r) => r.id === ruleId);
        if (!rule) continue;
        if (!claimed.has(rule.id)) {
          claimed.add(rule.id);
          rule.modeId = mode.id;
          await db.rules.update(rule.id, { modeId: mode.id });
        } else {
          const copy = { ...rule, id: `${rule.id}__${mode.id}`, modeId: mode.id };
          await db.rules.put(copy);
        }
      }
      if (legacyIds.length > 0) {
        const legacyMode = mode as LegacyMode;
        delete legacyMode.ruleIds;
        await db.modes.put({ ...legacyMode });
      }
    }
    for (const rule of allRules) {
      if (!rule.modeId) {
        await db.rules.update(rule.id, { modeId: settings.activeModeId, enabled: false });
      }
    }
    await updateSettings({ rulesOwnedMigrated: true });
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
    type: 'lifecycle',
    timestamp: now,
    details: 'Extension started.',
  });

  // Resume sessions persisted before a service worker restart. Without this,
  // the time between the worker's death and its next wake would be lost.
  await restoreSessions().catch(console.error);
  await restoreCountedTabs().catch(console.error);
  await restoreDailyTicker().catch(console.error);

  // The in-memory idle state resets to 'active' on every worker start; ask the
  // browser for the real state so we don't time a locked or idle machine.
  try {
    state.idleState = await chrome.idle.queryState(IDLE_DETECTION_SECONDS);
  } catch {
    // Keep the default 'active' if the query fails.
  }

  // Restore focused window so tab activation events can be evaluated right away
  // after an extension reload, even before a windows.onFocusChanged event fires.
  const focusedWindow = await chrome.windows.getLastFocused({ populate: false });
  if (focusedWindow?.id) {
    state.focusedWindowId = focusedWindow.id;
  }

  // Idle machine: keep sessions alive but suspended (audible tabs exempt) so a
  // short interruption can still be bridged when the machine wakes.
  if (state.idleState !== 'active') {
    if (await hasAudibleTab()) {
      await debug({
        type: 'idle',
        timestamp: now,
        details: `Startup: idle state "${state.idleState}" ignored because an audible tab is playing.`,
      });
    } else {
      for (const session of state.activeSessions.values()) {
        session.suspendedAt ??= now;
      }
      await persistSessions();
      // The machine was idle while the worker was dead: sessions will not
      // count that span (they finalize at suspension), so neither does the
      // daily total — drop the restored cursor without settling it.
      state.dailyCursor = null;
      await persistDailyTicker();
      await reevaluateActiveTabs();
      return;
    }
  }

  // A restored session resumes (keeping its original startedAt) only when the
  // tab it describes is still the active tab of its window with the same URL;
  // anything stale is finalized and replaced with reality.
  const resumeOrReplace = async (tab: chrome.tabs.Tab): Promise<void> => {
    if (!tab.windowId) return;
    const session = state.activeSessions.get(tab.windowId);
    // An empty-URL session never counts as a match: it was captured before the
    // tab committed its navigation, so rebuild it from the tab's current state.
    if (session && session.url && session.tabId === tab.id && session.url === (tab.url || '')) {
      await debug({
        type: 'sessionStarted',
        timestamp: now,
        tabId: tab.id,
        windowId: tab.windowId,
        url: tab.url,
        domain: session.domain,
        details: `Session resumed after worker restart (age ${Math.floor((now - session.startedAt) / 1000)}s).`,
      });
      return;
    }
    await startSession(tab, now);
  };

  if (settings.trackBackgroundWindows) {
    const tabs = await getActiveTabsInAllWindows();
    const seenWindowIds = new Set<number>();
    for (const tab of tabs) {
      if (!tab.windowId) continue;
      seenWindowIds.add(tab.windowId);
      await resumeOrReplace(tab);
    }
    // Windows that disappeared while the worker was dead.
    for (const winId of Array.from(state.activeSessions.keys())) {
      if (!seenWindowIds.has(winId)) {
        await stopSessionForWindow(winId, now);
      }
    }
  } else {
    for (const winId of Array.from(state.activeSessions.keys())) {
      if (winId !== state.focusedWindowId) {
        await stopSessionForWindow(winId, now);
      }
    }
    if (state.focusedWindowId) {
      const tabs = await chrome.tabs.query({ active: true, windowId: state.focusedWindowId });
      if (tabs[0]) {
        await resumeOrReplace(tabs[0]);
      } else {
        await stopSessionForWindow(state.focusedWindowId, now);
      }
    }
  }

  await syncDailyTicker(now);
  await reevaluateActiveTabs();
}

export async function flushAllSessions(reason: string): Promise<void> {
  const now = Date.now();
  await debug({
    type: 'lifecycle',
    timestamp: now,
    details: `Extension suspending (${reason}); all sessions flushed.`,
  });
  for (const [winId] of state.activeSessions) {
    await stopSessionForWindow(winId, now);
  }
}

// `from` is the accounting cursor position to settle from; callers that claim
// the cursor synchronously before awaiting (see syncSessionForWindow) pass the
// pre-claim value explicitly.
async function finalizeSession(session: ActiveSession, until: number, from?: number): Promise<void> {
  const flushFrom = from ?? session.flushedAt;
  if (!session || until <= flushFrom) return;
  if (!session.domain) return;
  const seconds = Math.floor((until - flushFrom) / 1000);
  if (seconds <= 0) return;

  const date = dateString(flushFrom);
  await debug({
    type: 'sessionFinalized',
    timestamp: until,
    tabId: session.tabId,
    windowId: session.windowId,
    url: session.url,
    domain: session.domain,
    details: `Recorded ${seconds}s for ${date}.`,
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

// Other extensions' pages expose no readable identifier of their own; the tab
// title is the best available name hint. Cached by extension id for the
// display layer; our own id is skipped since its name is known statically.
function captureExtensionName(tab: chrome.tabs.Tab): void {
  if (!tab.url?.startsWith('chrome-extension:') || !tab.title) return;
  try {
    const id = new URL(tab.url).hostname;
    if (!id || id === chrome.runtime.id) return;
    upsertExtName(id, tab.title).catch(() => {});
  } catch {
    // ignore
  }
}

async function startSession(tab: chrome.tabs.Tab, now: number): Promise<void> {
  if (!tab.id || !tab.windowId) return;

  captureExtensionName(tab);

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
    flushedAt: now,
  };
  state.activeSessions.set(windowId, session);
  await persistSessions();
  await syncDailyTicker(now);

  await debug({
    type: 'sessionStarted',
    timestamp: now,
    tabId: tab.id,
    windowId,
    url: tab.url,
    domain,
    title: tab.title,
    details: domain ? 'Started tracking.' : 'No trackable domain; time is not recorded.',
  });

  if (domain) {
    const lastCounted = state.countedTabs.get(tab.id);
    if (lastCounted !== domain) {
      state.countedTabs.set(tab.id, domain);
      await persistCountedTabs();
      incrementOpenCount(dateString(now), domain, now).catch(console.error);
      await debug({
        type: 'recordFlushed',
        timestamp: now,
        tabId: tab.id,
        windowId,
        url: tab.url,
        domain,
        details: `Open count +1${lastCounted ? ` (previous domain on this tab: ${lastCounted})` : ''}.`,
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

// Fallback entry points (focus changes, alarm syncs, idle resumes) use this
// instead of a bare "no session?" check: it also replaces a session whose URL
// is empty — created before the tab committed its navigation, or restored in
// that state after the committing event was lost during a worker restart.
async function ensureSessionForWindow(tab: chrome.tabs.Tab, now: number): Promise<void> {
  if (!tab.windowId) return;
  const session = state.activeSessions.get(tab.windowId);
  if (!session || (!session.url && tab.url)) {
    await startSession(tab, now);
  }
}

// A playing media tab means someone is still consuming content; treat the
// machine as in use even when there is no keyboard/mouse input.
async function hasAudibleTab(): Promise<boolean> {
  try {
    const tabs = await chrome.tabs.query({ audible: true });
    return tabs.length > 0;
  } catch {
    return false;
  }
}

async function stopSessionForWindow(windowId: number, now: number): Promise<void> {
  const session = state.activeSessions.get(windowId);
  if (!session) return;
  // Delete synchronously before the async finalize so a concurrent stop/start
  // on the same window cannot settle (and thus double-count) this session.
  state.activeSessions.delete(windowId);
  // A suspended session is finalized at the moment it was suspended, so the
  // idle tail never leaks into the stats.
  await finalizeSession(session, session.suspendedAt ?? now);
  await persistSessions();
  await syncDailyTicker(session.suspendedAt ?? now);
}

async function syncSessionForWindow(windowId: number, now: number): Promise<void> {
  const session = state.activeSessions.get(windowId);
  if (!session || session.suspendedAt) return;
  const seconds = Math.floor((now - session.flushedAt) / 1000);
  if (seconds <= 0) return;
  // Claim the cursor synchronously before any await: a concurrent sync then
  // sees nothing left to flush instead of settling the same span twice.
  // startedAt stays put so the displayed session elapsed runs continuously.
  const flushFrom = session.flushedAt;
  session.flushedAt += seconds * 1000;
  await finalizeSession(session, now, flushFrom);
  await persistSessions();
  await debug({
    type: 'recordFlushed',
    timestamp: now,
    tabId: session.tabId,
    windowId: session.windowId,
    url: session.url,
    domain: session.domain,
    details: `Periodic sync: ${seconds}s.`,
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
    await debug({
      type: 'tabActivated',
      timestamp: now,
      tabId,
      windowId,
      details: 'Skipped: window is not focused and background tracking is off.',
    });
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
  tab: chrome.tabs.Tab,
): Promise<void> {
  if (!tab.active || !tab.windowId) return;
  const windowId = tab.windowId;
  const settings = await getSettings();

  if (!(await shouldTrackWindow(windowId, settings.trackBackgroundWindows))) return;

  captureExtensionName(tab);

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
      details: session?.tabId === tabId ? 'Active tab URL changed.' : 'Active tab updated (no matching session).',
    });
    if (session && session.tabId === tabId) {
      await stopSessionForWindow(windowId, now);
      await startSession(tab, now);
    }
  } else if (changeInfo.status === 'complete') {
    // status changes fire for every page (including chrome-extension:// tabs,
    // which never report changeInfo.url), so this is the branch that can heal
    // a session created while the tab's URL was still empty.
    const healsEmptyUrl = !!session && !session.url && !!tab.url;
    await debug({
      type: 'tabUpdated',
      timestamp: now,
      tabId,
      windowId,
      url: tab.url,
      domain: getDomainLabel(tab.url) || '',
      title: tab.title,
      details: 'Active tab finished loading.',
    });
    if (!session || session.tabId !== tabId || healsEmptyUrl) {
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
    details: windowId === chrome.windows.WINDOW_ID_NONE ? 'All windows lost focus.' : `Window ${windowId} focused.`,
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
  }
  const tabs = await chrome.tabs.query({ active: true, windowId });
  if (tabs[0]) await ensureSessionForWindow(tabs[0], now);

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
  await persistCountedTabs();
  state.blockedTabs.delete(tabId);
  state.recentRedirects.delete(tabId);
  state.delayPasses.delete(tabId);

  await debug({
    type: 'tabRemoved',
    timestamp: now,
    tabId,
    windowId,
    details: windowId ? `From window ${windowId}.` : 'Tab removed.',
  });
  await logEvent({ type: 'tabRemoved', timestamp: now, tabId });
}

const OVERRIDE_EXPIRY_ALARM = 'cordon-override-expiry';

// Points a one-shot alarm at the earliest upcoming override expiry so blocking
// resumes the moment it lapses. chrome.alarms persists across worker restarts,
// so this survives the service worker lifecycle; the minute-granular sync
// alarm re-schedules it as a safety net.
export async function scheduleOverrideExpiryAlarm(): Promise<void> {
  const next = await getNextOverrideExpiry();
  await chrome.alarms.clear(OVERRIDE_EXPIRY_ALARM);
  if (next !== undefined) {
    await chrome.alarms.create(OVERRIDE_EXPIRY_ALARM, { when: next });
  }
}

export async function handleAlarm(alarm: chrome.alarms.Alarm): Promise<void> {
  if (alarm.name === 'cordon-sync') {
    const now = Date.now();
    for (const [winId] of state.activeSessions) {
      await syncSessionForWindow(winId, now);
    }
    await syncDailyTicker(now);

    const settings = await getSettings();
    if (settings.trackBackgroundWindows) {
      const tabs = await getActiveTabsInAllWindows();
      for (const tab of tabs) {
        await ensureSessionForWindow(tab, now);
      }
    } else if (state.focusedWindowId) {
      const tab = await getFocusedActiveTab();
      if (tab) await ensureSessionForWindow(tab, now);
    }

    // Re-evaluate active tabs periodically so time limits and override expirations
    // are enforced on the currently tracked tab(s).
    await reevaluateActiveTabs();
    // Self-heal the expiry alarm in case a scheduling path was missed.
    await scheduleOverrideExpiryAlarm();
  } else if (alarm.name === OVERRIDE_EXPIRY_ALARM) {
    // An override just expired: enforce blocking again immediately instead of
    // waiting for the next minute-granular sync.
    await cleanupExpiredOverrides();
    await reevaluateActiveTabs();
    await scheduleOverrideExpiryAlarm();
  } else if (alarm.name === 'cordon-cleanup') {
    const cutoff = Date.now() - 90 * 24 * 60 * 60 * 1000; // 90 days
    const { cleanupEventsBefore } = await import('../db/events');
    await cleanupEventsBefore(cutoff);
    const statsCutoffDate = dateString(Date.now() - STATS_RETENTION_DAYS * 24 * 60 * 60 * 1000);
    await cleanupStatsBefore(statsCutoffDate);
    await cleanupDailyTotalsBefore(statsCutoffDate);
    await cleanupHourlyTotalsBefore(statsCutoffDate);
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
      flushedAt: session.flushedAt,
      suspendedAt: session.suspendedAt,
      elapsedSeconds: sessionElapsedSeconds(session, now),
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

  // Today's wall-clock total = settled rows + the ticker's unaccounted span.
  // A cursor from before midnight contributes nothing here; the per-minute
  // alarm settlement attributes it to the right day shortly after.
  const todayTotalBase = (await getDailyTotal(today))?.totalSeconds ?? 0;
  const liveTickerSeconds =
    state.dailyCursor !== null && dateString(state.dailyCursor) === today
      ? Math.floor((Date.now() - state.dailyCursor) / 1000)
      : 0;

  return {
    activeMode,
    activeDomain: focusedSession?.domain,
    activeTabId: focusedSession?.tabId,
    blockedDomain: currentSite?.isBlocked ? currentSite.domain : undefined,
    currentSite,
    todayStats,
    todayTotalSeconds: todayTotalBase + liveTickerSeconds,
    dailyTickerCursor: state.dailyCursor,
    debugEnabled: settings.debugEnabled,
    trackBackgroundWindows: settings.trackBackgroundWindows,
    activeSession: focusedSession
      ? {
          url: focusedSession.url,
          domain: focusedSession.domain,
          startedAt: focusedSession.startedAt,
          flushedAt: focusedSession.flushedAt,
          suspendedAt: focusedSession.suspendedAt,
          elapsedSeconds: sessionElapsedSeconds(focusedSession, Date.now()),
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
      statusText = t('statusNoActiveSite') || 'No active site';
    } else if (currentSite.isInternal) {
      statusText = t('siteInternal') || 'Internal page';
    } else if (currentSite.hasOverride) {
      badgeText = ' ';
      badgeColor = '#F59E0B';
      statusText = t('siteOverridden') || 'Temporarily allowed';
    } else if (currentSite.isBlocked) {
      badgeText = ' ';
      badgeColor = '#EF4444';
      statusText = t('siteBlocked') || 'Blocked';
    } else {
      statusText = t('siteAllowed') || 'Allowed';
    }

    const modeName = mode ? t(mode.name) || mode.name : '';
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

// Computes the popup's current-site status.
//
// The status model has three layers (kept in sync with the interaction matrix
// in entrypoints/popup/App.vue):
//
//   Layer 1 — evaluation result for (site, active mode), a pure function:
//       allow exception hit  -> allowed (exempted)
//       intervention hit     -> blocked (overlay/block/redirect only;
//                               warn/delay never surface as "blocked")
//       no hit               -> allowed (default)
//
//   Layer 2 — provenance of the deciding rule: default / precise / catch-all
//       (via isCatchAllRule's canary probe). Provenance decides which
//       transitions are meaningful: deleting a precise rule is targeted,
//       deleting a catch-all is never offered.
//
//   Layer 3 — durability, only for exception hits: permanent (allow rule) or
//       time-boxed (override record with a countdown). A time-boxed exception
//       is conceptually a temporary allow rule; "cancel" deletes it, "make
//       permanent" replaces it with an allow rule.
//
// loadBearing marks whether a permanent exception is actually doing work:
// true when an intervention rule would hit the site without it (whitelist
// modes). A redundant exception behaves like the default-allowed state.
async function getCurrentSiteStatus(activeMode: import('../db/types').Mode | undefined) {
  const focusedWindow = state.focusedWindowId;
  if (!focusedWindow) return undefined;

  const tabs = await chrome.tabs.query({ active: true, windowId: focusedWindow });
  const tab = tabs[0];
  if (!tab?.id || !tab.url) return undefined;

  // Always label internal / special URLs so the popup can show them.
  // getDomain() unwraps blob:/filesystem: URLs, so those resolve to their origin.
  if (isChromeInternalUrl(tab.url) || !getDomain(tab.url)) {
    const label = getDomainLabel(tab.url) || 'other';
    const stat = await getStat(dateString(Date.now()), label);
    return {
      domain: label,
      url: tab.url,
      tabId: tab.id,
      isBlocked: false,
      hasOverride: false,
      isInternal: true,
      todaySeconds: stat?.totalSeconds || 0,
    };
  }

  const domain = getDomain(tab.url);
  if (!domain) return undefined;

  const override = activeMode ? await getActiveOverride(domain, activeMode.id) : undefined;
  const hasOverride = !!override;

  const stat = await getStat(dateString(Date.now()), domain);
  const todaySeconds = stat?.totalSeconds || 0;

  let blockingRule: import('../db/types').Rule | undefined;
  let allowedByRule = false;
  let allowRuleLoadBearing = false;
  let blockSourceCatchAll: boolean | undefined;
  let dormantRule: import('../db/types').Rule | undefined;
  let dormantReason: 'schedule' | 'limit' | undefined;
  if (activeMode) {
    const rules = await getAllRules();
    const activeRules = rules.filter((r) => r.modeId === activeMode.id && r.enabled);
    // Same matcher as the enforcement path; warn/delay are not blocking
    // states, so they must not surface as "blocked" in the popup.
    const hit = findBlockingResult(activeRules, tab.url, domain, todaySeconds)?.rule;
    const blocker = hit && hit.action !== 'warn' && hit.action !== 'delay' ? hit : undefined;
    allowedByRule = !!findAllowRule(activeRules, tab.url, domain, todaySeconds);
    allowRuleLoadBearing = allowedByRule && !!blocker;
    if (blocker) blockSourceCatchAll = isCatchAllRule(blocker);
    // An override or allow exception suppresses the blocked state, but the
    // underlying blocker is still probed above so the popup knows the
    // provenance (precise vs catch-all) of what would otherwise apply.
    if (!hasOverride && !allowedByRule) blockingRule = blocker;
    // Nothing applies right now: check whether a rule merely sleeps (outside
    // its window or under its budget) so the popup can explain the state.
    if (!blocker && !allowedByRule && !hasOverride) {
      const dormant = findDormantBlockingRule(activeRules, tab.url, domain, todaySeconds);
      if (dormant) {
        dormantRule = dormant.rule;
        dormantReason = dormant.reason;
      }
    }
  }

  return {
    domain,
    url: tab.url,
    tabId: tab.id,
    isBlocked: !!blockingRule,
    blockingRule,
    allowedByRule,
    allowRuleLoadBearing,
    blockSourceCatchAll,
    dormantRule,
    dormantReason,
    hasOverride,
    overrideExpiresAt: override?.expiresAt,
    isInternal: false,
    todaySeconds,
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
    details: enabled ? 'Debug logging enabled.' : 'Debug logging disabled.',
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
      await ensureSessionForWindow(tab, now);
    }
  }
  await debug({
    type: 'lifecycle',
    timestamp: Date.now(),
    details: enabled ? 'Background window tracking enabled.' : 'Background window tracking disabled.',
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
  await scheduleOverrideExpiryAlarm();

  await debug({
    type: 'mode',
    timestamp: Date.now(),
    details: `Mode switched to "${mode.name}".`,
  });

  await reevaluateActiveTabs();
}

export async function handleIdleStateChanged(newState: chrome.idle.IdleState): Promise<void> {
  const previousState = state.idleState;
  state.idleState = newState;
  const now = Date.now();

  await debug({
    type: 'idle',
    timestamp: now,
    details: `State changed: ${previousState} → ${newState}.`,
  });

  if (newState !== 'active') {
    if (await hasAudibleTab()) {
      await debug({
        type: 'idle',
        timestamp: now,
        details: `Idle state "${newState}" ignored: an audible tab is playing.`,
      });
    } else {
      // Suspend instead of finalizing: the session survives a short idle so it
      // can be bridged on resume.
      for (const session of state.activeSessions.values()) {
        session.suspendedAt ??= now;
      }
      await persistSessions();
      // Wall clock pauses at the suspension moment; a bridged resume will
      // backdate a fresh cursor to re-count this gap (see below).
      await syncDailyTicker(now);
    }
    await reevaluateActiveTabs();
    return;
  }

  // Back to active: bridge short suspensions (idle gap keeps counting), cut
  // long ones at the moment of suspension.
  let changed = false;
  let bridgedFrom: number | undefined;
  for (const [winId, session] of Array.from(state.activeSessions)) {
    if (!session.suspendedAt) continue;
    const suspendedSeconds = Math.floor((now - session.suspendedAt) / 1000);
    if (now - session.suspendedAt <= IDLE_BRIDGE_MS) {
      bridgedFrom = Math.min(bridgedFrom ?? session.suspendedAt, session.suspendedAt);
      session.suspendedAt = undefined;
      changed = true;
      await debug({
        type: 'sessionStarted',
        timestamp: now,
        tabId: session.tabId,
        windowId: winId,
        url: session.url,
        domain: session.domain,
        details: `Idle suspension bridged: ${suspendedSeconds}s of idle counted.`,
      });
    } else {
      await stopSessionForWindow(winId, now);
      await debug({
        type: 'sessionFinalized',
        timestamp: now,
        tabId: session.tabId,
        windowId: winId,
        url: session.url,
        domain: session.domain,
        details: `Idle suspension cut after ${suspendedSeconds}s idle.`,
      });
    }
  }
  if (changed) await persistSessions();
  // Bridged sessions re-count the idle gap, so the daily total must too:
  // backdate the fresh cursor to the suspension moment.
  await syncDailyTicker(now, bridgedFrom);

  const settings = await getSettings();
  if (settings.trackBackgroundWindows) {
    const tabs = await getActiveTabsInAllWindows();
    for (const tab of tabs) {
      await ensureSessionForWindow(tab, now);
    }
  } else if (state.focusedWindowId) {
    const tab = await getFocusedActiveTab();
    if (tab) await ensureSessionForWindow(tab, now);
  }

  await reevaluateActiveTabs();
}

function isOverridableUrl(value: string | undefined): value is string {
  return !!value && !isChromeInternalUrl(value);
}

export async function applyOverride(tabId: number, minutes: number, urlHint?: string): Promise<void> {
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

  let url = isOverridableUrl(urlHint) ? urlHint : undefined;
  if (!url && session) url = session.url;
  if (!url) {
    try {
      const tab = await chrome.tabs.get(tabId);
      if (isOverridableUrl(tab.url)) url = tab.url;
    } catch {
      // Tab may already be gone; nothing further can be overridden.
    }
  }

  const domain = url ? getDomain(url) : undefined;
  if (domain && url) {
    await createOverride(domain, mode.id, minutes * 60, url);
    await scheduleOverrideExpiryAlarm();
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
      details: `Override granted for ${minutes} minutes in mode "${mode.name}".`,
    });
    await evaluateAndNotify(tabId, url, domain);
  }

  await reevaluateActiveTabs();
}

export async function reevaluateActiveTabs(): Promise<void> {
  // Enforcement surfaces are broader than timing sessions: a blocked tab can
  // be visible without being tracked (for example in a background window).
  // Include blockedTabs so overrides and expiries reach every tab that can
  // currently show intervention UI.
  const sessionByTab = new Map<number, ActiveSession>();
  for (const session of state.activeSessions.values()) {
    sessionByTab.set(session.tabId, session);
  }

  const tabIds = new Set<number>([...sessionByTab.keys(), ...state.blockedTabs.keys()]);
  for (const tabId of tabIds) {
    let url = sessionByTab.get(tabId)?.url;
    if (!url) {
      try {
        const tab = await chrome.tabs.get(tabId);
        url = tab.url || '';
      } catch {
        state.blockedTabs.delete(tabId);
        continue;
      }
    }
    await evaluateAndNotify(tabId, url, getDomain(url));
  }
  await updateActionIcon();
}

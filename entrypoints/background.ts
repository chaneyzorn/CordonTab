import { defineBackground } from 'wxt/sandbox';
import {
  initializeDatabase,
  startupTracking,
  flushAllSessions,
  handleTabActivated,
  handleTabUpdated,
  handleWindowFocusChanged,
  handleTabRemoved,
  handleIdleStateChanged,
  handleAlarm,
  setupAlarms,
  getCurrentStatus,
  getDebugState,
  getDebugEventLogs,
  setDebugEnabled,
  setTrackBackgroundWindows,
  clearDebugEvents,
  switchMode,
  applyOverride,
} from '../background/tracker';
import { evaluateAndNotify, handleBeforeNavigate, grantDelayPass } from '../background/interception';
import {
  quickBlockDomain,
  quickAllowDomain,
  quickRemoveAllowDomain,
  quickOverrideDomain,
  quickRemoveDomainFromMode,
  cancelOverride,
} from '../background/quick-actions';
import { getDomain } from '../utils/domain';
import type {
  ExtensionMessage,
  SwitchModeMessage,
  OverrideMessage,
  QuickBlockDomainMessage,
  QuickAllowDomainMessage,
  QuickRemoveAllowDomainMessage,
  QuickOverrideDomainMessage,
  QuickRemoveDomainFromModeMessage,
  CancelOverrideMessage,
  CloseTabMessage,
  DelayPassedMessage,
  GetDebugEventsMessage,
  SetDebugEnabledMessage,
  SetTrackBackgroundWindowsMessage,
} from '../utils/messaging';

export default defineBackground(() => {
  // Event and message handlers must not touch session state until startup has
  // restored the persisted tables; otherwise a handler that fires during the
  // startup window would see empty maps and overwrite them.
  const ready: Promise<void> = initializeDatabase()
    .then(() => startupTracking())
    .then(() => reinjectContentScripts())
    .catch(console.error);

  function afterReady<T extends unknown[]>(fn: (...args: T) => Promise<void>): (...args: T) => void {
    return (...args: T) => {
      ready.then(() => fn(...args)).catch(console.error);
    };
  }

  setupAlarms();

  async function reinjectContentScripts(): Promise<void> {
    try {
      const tabs = await chrome.tabs.query({});
      for (const tab of tabs) {
        if (tab.id && tab.url && (tab.url.startsWith('http://') || tab.url.startsWith('https://'))) {
          await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            files: ['content-scripts/content.js'],
          });
        }
      }
    } catch {
      // Ignore tabs that cannot be injected (e.g., chrome://, discarded)
    }
  }

  chrome.tabs.onActivated.addListener(afterReady(handleTabActivated));

  chrome.webNavigation.onBeforeNavigate.addListener((details) => {
    if (details.frameId !== 0 || details.tabId < 0) return;
    handleBeforeNavigate(details.tabId, details.url).catch(console.error);
  });

  chrome.tabs.onUpdated.addListener(afterReady(handleTabUpdated));

  chrome.windows.onFocusChanged.addListener(afterReady(handleWindowFocusChanged));

  chrome.tabs.onRemoved.addListener(afterReady(handleTabRemoved));

  chrome.idle.onStateChanged.addListener(afterReady(handleIdleStateChanged));

  chrome.alarms.onAlarm.addListener(afterReady(handleAlarm));

  chrome.runtime.onSuspend.addListener(() => {
    flushAllSessions('suspend').catch(console.error);
  });

  // First run: open the options page with a welcome card that explains the
  // preset modes and rules, so the enabled-by-default presets never surprise.
  chrome.runtime.onInstalled.addListener((details) => {
    if (details.reason === 'install') {
      chrome.tabs.create({ url: chrome.runtime.getURL('options.html?welcome=1') });
    }
  });

  chrome.runtime.onMessage.addListener((message: ExtensionMessage, sender, sendResponse) => {
    (async () => {
      await ready;
      switch (message.type) {
        case 'GET_STATUS': {
          const status = await getCurrentStatus();
          sendResponse(status);
          break;
        }
        case 'SWITCH_MODE': {
          await switchMode((message as SwitchModeMessage).modeId);
          const status = await getCurrentStatus();
          sendResponse(status);
          break;
        }
        case 'OVERRIDE': {
          const { minutes, url } = message as OverrideMessage;
          const tabId = (message as OverrideMessage).tabId ?? sender.tab?.id;
          if (tabId) {
            await applyOverride(tabId, minutes, url);
          }
          sendResponse({ ok: true });
          break;
        }
        case 'QUICK_BLOCK_DOMAIN': {
          const { domain } = message as QuickBlockDomainMessage;
          await quickBlockDomain(domain);
          sendResponse({ ok: true });
          break;
        }
        case 'QUICK_ALLOW_DOMAIN': {
          const { domain } = message as QuickAllowDomainMessage;
          await quickAllowDomain(domain);
          sendResponse({ ok: true });
          break;
        }
        case 'QUICK_REMOVE_ALLOW_DOMAIN': {
          const { domain } = message as QuickRemoveAllowDomainMessage;
          await quickRemoveAllowDomain(domain);
          sendResponse({ ok: true });
          break;
        }
        case 'QUICK_OVERRIDE_DOMAIN': {
          const { domain, seconds } = message as QuickOverrideDomainMessage;
          await quickOverrideDomain(domain, seconds);
          sendResponse({ ok: true });
          break;
        }
        case 'QUICK_REMOVE_DOMAIN_FROM_MODE': {
          const { domain } = message as QuickRemoveDomainFromModeMessage;
          await quickRemoveDomainFromMode(domain);
          sendResponse({ ok: true });
          break;
        }
        case 'CANCEL_OVERRIDE': {
          const { domain } = message as CancelOverrideMessage;
          await cancelOverride(domain);
          sendResponse({ ok: true });
          break;
        }
        case 'CLOSE_TAB': {
          const tabId = (message as CloseTabMessage).tabId ?? sender.tab?.id;
          if (tabId) {
            await chrome.tabs.remove(tabId);
          }
          sendResponse({ ok: true });
          break;
        }
        case 'EVALUATE_TAB': {
          const tabId = sender.tab?.id;
          const url = sender.tab?.url;
          if (tabId && url) {
            await evaluateAndNotify(tabId, url, getDomain(url));
          }
          sendResponse({ ok: true });
          break;
        }
        case 'DELAY_PASSED': {
          const tabId = sender.tab?.id;
          const { url } = message as DelayPassedMessage;
          if (tabId && url) {
            grantDelayPass(tabId, url);
          }
          sendResponse({ ok: true });
          break;
        }
        case 'GET_DEBUG_STATE': {
          const debugState = await getDebugState();
          sendResponse(debugState);
          break;
        }
        case 'GET_DEBUG_EVENTS': {
          const { limit, afterId } = message as GetDebugEventsMessage;
          const events = await getDebugEventLogs(limit, afterId);
          sendResponse(events);
          break;
        }
        case 'SET_DEBUG_ENABLED': {
          const { enabled } = message as SetDebugEnabledMessage;
          await setDebugEnabled(enabled);
          sendResponse({ ok: true });
          break;
        }
        case 'SET_TRACK_BACKGROUND_WINDOWS': {
          const { enabled } = message as SetTrackBackgroundWindowsMessage;
          await setTrackBackgroundWindows(enabled);
          sendResponse({ ok: true });
          break;
        }
        case 'CLEAR_DEBUG_EVENTS': {
          await clearDebugEvents();
          sendResponse({ ok: true });
          break;
        }
        default:
          sendResponse({ ok: false, error: 'Unknown message type' });
      }
    })();
    return true; // async response
  });
});

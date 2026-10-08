import { defineBackground } from 'wxt/sandbox';
import {
  initializeDatabase,
  handleTabActivated,
  handleTabUpdated,
  handleWindowFocusChanged,
  handleTabRemoved,
  handleAlarm,
  setupAlarms,
  getCurrentStatus,
  switchMode,
  applyOverride,
} from '../background/tracker';
import type {
  ExtensionMessage,
  ExtensionStatus,
  GetStatusMessage,
  SwitchModeMessage,
  OverrideMessage,
  CloseTabMessage,
} from '../utils/messaging';

export default defineBackground(() => {
  initializeDatabase().catch(console.error);
  setupAlarms();

  chrome.tabs.onActivated.addListener((activeInfo) => {
    handleTabActivated(activeInfo).catch(console.error);
  });

  chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    handleTabUpdated(tabId, changeInfo, tab).catch(console.error);
  });

  chrome.windows.onFocusChanged.addListener((windowId) => {
    handleWindowFocusChanged(windowId).catch(console.error);
  });

  chrome.tabs.onRemoved.addListener((tabId) => {
    handleTabRemoved(tabId).catch(console.error);
  });

  chrome.alarms.onAlarm.addListener((alarm) => {
    handleAlarm(alarm).catch(console.error);
  });

  chrome.runtime.onMessage.addListener((message: ExtensionMessage, sender, sendResponse) => {
    (async () => {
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
          const { minutes } = message as OverrideMessage;
          const tabId = (message as OverrideMessage).tabId ?? sender.tab?.id;
          if (tabId) {
            await applyOverride(tabId, minutes);
          }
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
        default:
          sendResponse({ ok: false, error: 'Unknown message type' });
      }
    })();
    return true; // async response
  });
});

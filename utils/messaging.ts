import type { Rule, Mode, DomainStat } from '../db/types';

export type MessageType =
  | 'GET_STATUS'
  | 'SWITCH_MODE'
  | 'OVERRIDE'
  | 'CLOSE_TAB'
  | 'BLOCK'
  | 'ALLOW'
  | 'GET_DEBUG_STATE'
  | 'GET_DEBUG_EVENTS'
  | 'SET_DEBUG_ENABLED'
  | 'SET_TRACK_BACKGROUND_WINDOWS'
  | 'CLEAR_DEBUG_EVENTS';

export interface BaseMessage {
  type: MessageType;
}

export interface GetStatusMessage extends BaseMessage {
  type: 'GET_STATUS';
}

export interface SwitchModeMessage extends BaseMessage {
  type: 'SWITCH_MODE';
  modeId: string;
}

export interface OverrideMessage extends BaseMessage {
  type: 'OVERRIDE';
  tabId: number;
  minutes: number;
}

export interface CloseTabMessage extends BaseMessage {
  type: 'CLOSE_TAB';
  tabId: number;
}

export interface BlockMessage extends BaseMessage {
  type: 'BLOCK';
  rule: Rule;
  domain: string;
  usedSeconds: number;
  limitSeconds?: number;
}

export interface AllowMessage extends BaseMessage {
  type: 'ALLOW';
}

export interface GetDebugStateMessage extends BaseMessage {
  type: 'GET_DEBUG_STATE';
}

export interface GetDebugEventsMessage extends BaseMessage {
  type: 'GET_DEBUG_EVENTS';
  limit?: number;
}

export interface SetDebugEnabledMessage extends BaseMessage {
  type: 'SET_DEBUG_ENABLED';
  enabled: boolean;
}

export interface SetTrackBackgroundWindowsMessage extends BaseMessage {
  type: 'SET_TRACK_BACKGROUND_WINDOWS';
  enabled: boolean;
}

export interface ClearDebugEventsMessage extends BaseMessage {
  type: 'CLEAR_DEBUG_EVENTS';
}

export type ExtensionMessage =
  | GetStatusMessage
  | SwitchModeMessage
  | OverrideMessage
  | CloseTabMessage
  | BlockMessage
  | AllowMessage
  | GetDebugStateMessage
  | GetDebugEventsMessage
  | SetDebugEnabledMessage
  | SetTrackBackgroundWindowsMessage
  | ClearDebugEventsMessage;

export interface ExtensionStatus {
  activeMode?: Mode;
  activeDomain?: string;
  activeTabId?: number;
  blockedDomain?: string;
  todayStats: DomainStat[];
  debugEnabled: boolean;
  trackBackgroundWindows: boolean;
  activeSession?: {
    url: string;
    domain: string;
    startedAt: number;
    elapsedSeconds: number;
    todaySeconds: number;
  };
  activeSessions?: {
    windowId: number;
    tabId: number;
    url: string;
    domain: string;
    startedAt: number;
    elapsedSeconds: number;
    todaySeconds: number;
    isFocused: boolean;
  }[];
}

export function sendMessage<T = unknown>(message: ExtensionMessage): Promise<T> {
  return chrome.runtime.sendMessage(message) as Promise<T>;
}

export function sendTabMessage<T = unknown>(tabId: number, message: ExtensionMessage): Promise<T> {
  return chrome.tabs.sendMessage(tabId, message) as Promise<T>;
}

import type { Rule, Mode, DomainStat } from '../db/types';

export type MessageType =
  | 'GET_STATUS'
  | 'SWITCH_MODE'
  | 'OVERRIDE'
  | 'QUICK_BLOCK_DOMAIN'
  | 'QUICK_ALLOW_DOMAIN'
  | 'QUICK_REMOVE_ALLOW_DOMAIN'
  | 'QUICK_OVERRIDE_DOMAIN'
  | 'QUICK_REMOVE_DOMAIN_FROM_MODE'
  | 'CANCEL_OVERRIDE'
  | 'CLOSE_TAB'
  | 'EVALUATE_TAB'
  | 'DELAY_PASSED'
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
  tabId?: number;
  // URL at the moment the user confirms the override. The worker prefers this
  // over its session snapshot so a stale tracking record cannot target the
  // wrong domain.
  url?: string;
  minutes: number;
}

export interface QuickBlockDomainMessage extends BaseMessage {
  type: 'QUICK_BLOCK_DOMAIN';
  domain: string;
}

export interface QuickAllowDomainMessage extends BaseMessage {
  type: 'QUICK_ALLOW_DOMAIN';
  domain: string;
}

export interface QuickRemoveAllowDomainMessage extends BaseMessage {
  type: 'QUICK_REMOVE_ALLOW_DOMAIN';
  domain: string;
}

export interface QuickOverrideDomainMessage extends BaseMessage {
  type: 'QUICK_OVERRIDE_DOMAIN';
  domain: string;
  seconds: number;
}

export interface QuickRemoveDomainFromModeMessage extends BaseMessage {
  type: 'QUICK_REMOVE_DOMAIN_FROM_MODE';
  domain: string;
}

export interface CancelOverrideMessage extends BaseMessage {
  type: 'CANCEL_OVERRIDE';
  domain: string;
}

export interface CloseTabMessage extends BaseMessage {
  type: 'CLOSE_TAB';
  tabId?: number;
}

export interface EvaluateTabMessage extends BaseMessage {
  type: 'EVALUATE_TAB';
}

export interface DelayPassedMessage extends BaseMessage {
  type: 'DELAY_PASSED';
  url: string;
}

export interface BlockMessage extends BaseMessage {
  type: 'BLOCK';
  rule: Rule;
  domain: string;
  usedSeconds: number;
  limitSeconds?: number;
  modeName: string;
  reason: 'limit' | 'schedule' | 'always';
  allowOverride?: boolean;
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
  afterId?: number;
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
  | QuickBlockDomainMessage
  | QuickAllowDomainMessage
  | QuickRemoveAllowDomainMessage
  | QuickOverrideDomainMessage
  | QuickRemoveDomainFromModeMessage
  | CancelOverrideMessage
  | CloseTabMessage
  | EvaluateTabMessage
  | DelayPassedMessage
  | BlockMessage
  | AllowMessage
  | GetDebugStateMessage
  | GetDebugEventsMessage
  | SetDebugEnabledMessage
  | SetTrackBackgroundWindowsMessage
  | ClearDebugEventsMessage;

export interface CurrentSiteStatus {
  domain: string;
  url: string;
  tabId: number;
  isBlocked: boolean;
  blockingRule?: Rule;
  // Layer 2/3 status fields (see the model comment at getCurrentSiteStatus):
  allowedByRule?: boolean; // a permanent exception (allow rule) currently exempts the site
  allowRuleLoadBearing?: boolean; // the exception is suppressing a real intervention hit
  blockSourceCatchAll?: boolean; // the underlying blocker is a catch-all rule
  // A blocking rule exists but is inert right now (outside its schedule, or
  // its daily budget is not yet exhausted); explains an "allowed" state.
  dormantRule?: Rule;
  dormantReason?: 'schedule' | 'limit';
  hasOverride: boolean;
  overrideExpiresAt?: number;
  isInternal?: boolean;
  todaySeconds?: number;
}

export interface ExtensionStatus {
  activeMode?: Mode;
  activeDomain?: string;
  activeTabId?: number;
  blockedDomain?: string;
  currentSite?: CurrentSiteStatus;
  todayStats: DomainStat[];
  debugEnabled: boolean;
  trackBackgroundWindows: boolean;
  activeSession?: {
    url: string;
    domain: string;
    startedAt: number;
    flushedAt: number;
    suspendedAt?: number;
    elapsedSeconds: number;
    todaySeconds: number;
  };
  activeSessions?: {
    windowId: number;
    tabId: number;
    url: string;
    domain: string;
    startedAt: number;
    flushedAt: number;
    suspendedAt?: number;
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

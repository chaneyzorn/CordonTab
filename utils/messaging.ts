import type { Rule, Mode, DomainStat } from '../db/types';

export type MessageType =
  | 'GET_STATUS'
  | 'SWITCH_MODE'
  | 'OVERRIDE'
  | 'CLOSE_TAB'
  | 'BLOCK'
  | 'ALLOW';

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

export type ExtensionMessage =
  | GetStatusMessage
  | SwitchModeMessage
  | OverrideMessage
  | CloseTabMessage
  | BlockMessage
  | AllowMessage;

export interface ExtensionStatus {
  activeMode?: Mode;
  activeDomain?: string;
  activeTabId?: number;
  blockedDomain?: string;
  todayStats: DomainStat[];
}

export function sendMessage<T = unknown>(message: ExtensionMessage): Promise<T> {
  return chrome.runtime.sendMessage(message) as Promise<T>;
}

export function sendTabMessage<T = unknown>(tabId: number, message: ExtensionMessage): Promise<T> {
  return chrome.tabs.sendMessage(tabId, message) as Promise<T>;
}

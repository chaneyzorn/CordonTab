export type EventType =
  | 'tabActivated'
  | 'tabUpdated'
  | 'tabRemoved'
  | 'windowFocused'
  | 'windowRemoved'
  | 'idle'
  | 'block'
  | 'allowOverride';

export interface EventRecord {
  id?: number;
  timestamp: number;
  type: EventType;
  tabId?: number;
  windowId?: number;
  url?: string;
  domain?: string;
  title?: string;
}

export type MatchType = 'domain' | 'glob' | 'regex';
// warn: passive banner; delay: countdown gate; overlay: blurred overlay;
// block: hard redirect to the built-in blocked page; redirect: custom target.
export type RuleAction = 'warn' | 'delay' | 'overlay' | 'block' | 'redirect';

export interface TimeWindow {
  days: number[]; // 0 = Sunday, 6 = Saturday
  start: string; // "HH:mm"
  end: string; // "HH:mm"
}

export interface Rule {
  id: string;
  name: string;
  enabled: boolean;
  matchType: MatchType;
  pattern: string;
  action: RuleAction;
  dailyLimitSeconds?: number;
  schedule?: TimeWindow[];
  redirectUrl?: string; // redirect action; falls back to the blocked page
  delaySeconds?: number; // delay action countdown, defaults to 10
  allowOverride?: boolean; // overlay/block: show temporary-allow options, default true
}

export interface Mode {
  id: string;
  name: string;
  description?: string;
  type: 'preset' | 'custom';
  ruleIds: string[];
  schedule?: TimeWindow[];
  order: number;
}

export interface Override {
  id: string;
  domain: string;
  modeId: string;
  createdAt: number;
  expiresAt: number;
  durationSeconds: number;
  url?: string;
}

export interface DomainStat {
  id?: [string, string]; // [date, domain]
  date: string; // "YYYY-MM-DD"
  domain: string;
  totalSeconds: number;
  openCount: number;
  firstSeenAt: number;
  lastSeenAt: number;
}

export interface Settings {
  id: 'global';
  activeModeId: string;
  trackingEnabled: boolean;
  overrideMinutes: number;
  lastCleanupAt: number;
  debugEnabled: boolean;
  trackBackgroundWindows: boolean;
  debugEventsGeneration: number;
  presetsSeeded?: boolean;
  actionsMigrated?: boolean;
}

export type DebugEventType =
  | 'tabActivated'
  | 'tabUpdated'
  | 'tabRemoved'
  | 'windowFocused'
  | 'windowRemoved'
  | 'idle'
  | 'sessionStarted'
  | 'sessionFinalized'
  | 'recordFlushed'
  | 'block'
  | 'allowOverride'
  | 'debugToggled';

export interface DebugEvent {
  id?: number;
  timestamp: number;
  type: DebugEventType;
  tabId?: number;
  windowId?: number;
  url?: string;
  domain?: string;
  title?: string;
  details?: string;
}

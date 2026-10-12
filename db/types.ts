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
// block: hard redirect to the built-in blocked page; redirect: custom target;
// allow: exception — a matched, active allow rule exempts the site from all
// intervention rules of the mode.
export type RuleAction = 'warn' | 'delay' | 'overlay' | 'block' | 'redirect' | 'allow';

export interface TimeWindow {
  days: number[]; // 0 = Sunday, 6 = Saturday
  start: string; // "HH:mm"
  end: string; // "HH:mm"
}

export interface Rule {
  id: string;
  // Owning mode. Rules are exclusive sub-resources of a mode (no sharing);
  // "copy to another mode" duplicates the rule with a new id.
  modeId: string;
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

export interface DailyTotal {
  date: string; // "YYYY-MM-DD"
  // Wall-clock seconds with at least one session actively timing; parallel
  // windows count once, unlike the per-domain stats which sum them.
  totalSeconds: number;
  updatedAt: number;
}

export interface HourlyTotal {
  dateHour: string; // "YYYY-MM-DD HH" (local time, HH = 00..23)
  totalSeconds: number;
  updatedAt: number;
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
  // Whether the popup shows the debug tab (toggled from the options debug
  // page). Off by default: debug info is not something regular users need.
  popupDebugTab: boolean;
  presetsSeeded?: boolean;
  actionsMigrated?: boolean;
  rulesOwnedMigrated?: boolean;
}

export interface ExtName {
  id: string; // extension id (the hostname of chrome-extension://<id>/...)
  name: string;
  updatedAt: number;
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
  | 'lifecycle'
  | 'mode'
  | 'rule'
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

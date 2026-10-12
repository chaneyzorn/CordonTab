import Dexie, { type EntityTable } from 'dexie';
import type {
  EventRecord,
  Rule,
  Mode,
  DomainStat,
  DailyTotal,
  HourlyTotal,
  Settings,
  DebugEvent,
  Override,
  ExtName,
} from './types';

export class CordonTabDatabase extends Dexie {
  events!: EntityTable<EventRecord, 'id'>;
  debugEvents!: EntityTable<DebugEvent, 'id'>;
  rules!: EntityTable<Rule, 'id'>;
  modes!: EntityTable<Mode, 'id'>;
  overrides!: EntityTable<Override, 'id'>;
  stats!: EntityTable<DomainStat, 'id'>;
  dailyTotals!: EntityTable<DailyTotal, 'date'>;
  hourlyTotals!: EntityTable<HourlyTotal, 'dateHour'>;
  settings!: EntityTable<Settings, 'id'>;
  extNames!: EntityTable<ExtName, 'id'>;

  constructor() {
    super('CordonTabDatabase');
    this.version(3).stores({
      events: '++id, timestamp, type, domain',
      debugEvents: '++id, timestamp, type, domain',
      rules: 'id, name, enabled',
      modes: 'id, name, type, order, isActive',
      overrides: 'id, domain, modeId, expiresAt',
      stats: '[date+domain], date, domain',
      settings: 'id',
    });
    // Drop the isActive index: active mode is tracked by settings.activeModeId only
    this.version(4).stores({
      modes: 'id, name, type, order',
    });
    // Rules are owned by a single mode via rule.modeId
    this.version(5).stores({
      rules: 'id, name, enabled, modeId',
    });
    // Display-name hints for other extensions' pages, keyed by extension id
    this.version(6).stores({
      extNames: 'id',
    });
    // Wall-clock daily usage totals, one row per day
    this.version(7).stores({
      dailyTotals: 'date',
    });
    // Same wall-clock metric at hour granularity, for the today view
    this.version(8).stores({
      hourlyTotals: 'dateHour',
    });
  }
}

export const db = new CordonTabDatabase();

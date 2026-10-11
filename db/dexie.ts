import Dexie, { type EntityTable } from 'dexie';
import type { EventRecord, Rule, Mode, DomainStat, Settings, DebugEvent, Override } from './types';

export class CordonTabDatabase extends Dexie {
  events!: EntityTable<EventRecord, 'id'>;
  debugEvents!: EntityTable<DebugEvent, 'id'>;
  rules!: EntityTable<Rule, 'id'>;
  modes!: EntityTable<Mode, 'id'>;
  overrides!: EntityTable<Override, 'id'>;
  stats!: EntityTable<DomainStat, 'id'>;
  settings!: EntityTable<Settings, 'id'>;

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
  }
}

export const db = new CordonTabDatabase();

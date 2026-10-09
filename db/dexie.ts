import Dexie, { type EntityTable } from 'dexie';
import type { EventRecord, Rule, Mode, DomainStat, Settings, DebugEvent } from './types';

export class CordonTabDatabase extends Dexie {
  events!: EntityTable<EventRecord, 'id'>;
  debugEvents!: EntityTable<DebugEvent, 'id'>;
  rules!: EntityTable<Rule, 'id'>;
  modes!: EntityTable<Mode, 'id'>;
  stats!: EntityTable<DomainStat, 'id'>;
  settings!: EntityTable<Settings, 'id'>;

  constructor() {
    super('CordonTabDatabase');
    this.version(2).stores({
      events: '++id, timestamp, type, domain',
      debugEvents: '++id, timestamp, type, domain',
      rules: 'id, name, enabled',
      modes: 'id, name, type, order, isActive',
      stats: '[date+domain], date, domain',
      settings: 'id',
    });
  }
}

export const db = new CordonTabDatabase();

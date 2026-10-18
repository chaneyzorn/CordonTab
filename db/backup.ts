import { db } from './dexie';
import { getSettings } from './settings';
import type { DailyTotal, DomainStat, HourlyTotal, Mode, Override, Rule, Settings } from './types';

// Backup envelope format. The envelope exists so future schema changes can be
// recognized and migrated on import: files without `formatVersion` are legacy
// bare exports (the pre-envelope shape `{ rules, modes, stats, events }`).
export const BACKUP_FORMAT_VERSION = 1;

export type BackupSection = 'config' | 'stats';

export interface BackupFile {
  app: 'cordontab';
  formatVersion: number;
  exportedAt: number;
  sections: BackupSection[];
  data: {
    // config: the blocking setup — modes, their rules, overrides, and the
    // user-facing half of settings (operational migration flags stay local).
    modes?: Mode[];
    rules?: Rule[];
    overrides?: Override[];
    settings?: Partial<Settings>;
    // stats: usage history. dailyTotals/hourlyTotals are a distinct
    // wall-clock metric and cannot be derived back from per-domain stats.
    stats?: DomainStat[];
    dailyTotals?: DailyTotal[];
    hourlyTotals?: HourlyTotal[];
  };
}

export type BackupParseErrorCode = 'notJson' | 'notBackup' | 'tooNew';

export class BackupParseError extends Error {
  constructor(public code: BackupParseErrorCode) {
    super(code);
  }
}

export interface RestoreSummary {
  sections: BackupSection[];
  modes: number;
  rules: number;
  // Rules dropped because their modeId pointed at a mode not in the backup.
  droppedRules: number;
  stats: number;
}

// Only user preferences cross the boundary; migration/seed/cleanup flags
// describe the local database's history and are re-derived on restore.
function pickUserSettings(s: Settings): Partial<Settings> {
  return {
    activeModeId: s.activeModeId,
    trackingEnabled: s.trackingEnabled,
    trackBackgroundWindows: s.trackBackgroundWindows,
    debugEnabled: s.debugEnabled,
    popupDebugTab: s.popupDebugTab,
  };
}

export async function buildBackup(sections: BackupSection[]): Promise<BackupFile> {
  const data: BackupFile['data'] = {};
  if (sections.includes('config')) {
    [data.modes, data.rules, data.overrides] = await Promise.all([
      db.modes.toArray(),
      db.rules.toArray(),
      db.overrides.toArray(),
    ]);
    data.settings = pickUserSettings(await getSettings());
  }
  if (sections.includes('stats')) {
    [data.stats, data.dailyTotals, data.hourlyTotals] = await Promise.all([
      db.stats.toArray(),
      db.dailyTotals.toArray(),
      db.hourlyTotals.toArray(),
    ]);
  }
  return { app: 'cordontab', formatVersion: BACKUP_FORMAT_VERSION, exportedAt: Date.now(), sections, data };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// Lenient record filter: keeps objects, drops anything that clearly is not a
// table row. Field-level defaults are already handled by the readers
// (getSettings merges DEFAULT_SETTINGS; optional record fields stay optional).
function rows<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value.filter(isRecord) as T[]) : [];
}

function normalizeV1(obj: Record<string, unknown>): BackupFile {
  const data = isRecord(obj.data) ? obj.data : {};
  const sections: BackupSection[] = [];
  const file: BackupFile = {
    app: 'cordontab',
    formatVersion: BACKUP_FORMAT_VERSION,
    exportedAt: typeof obj.exportedAt === 'number' ? obj.exportedAt : 0,
    sections,
    data: {},
  };
  const hasConfig = Array.isArray(data.modes) || Array.isArray(data.rules);
  const hasStats = Array.isArray(data.stats) || Array.isArray(data.dailyTotals) || Array.isArray(data.hourlyTotals);
  if (hasConfig) {
    sections.push('config');
    file.data.modes = rows<Mode>(data.modes);
    file.data.rules = rows<Rule>(data.rules);
    file.data.overrides = rows<Override>(data.overrides);
    if (isRecord(data.settings)) file.data.settings = pickUserSettings(data.settings as unknown as Settings);
  }
  if (hasStats) {
    sections.push('stats');
    file.data.stats = rows<DomainStat>(data.stats);
    file.data.dailyTotals = rows<DailyTotal>(data.dailyTotals);
    file.data.hourlyTotals = rows<HourlyTotal>(data.hourlyTotals);
  }
  if (sections.length === 0) throw new BackupParseError('notBackup');
  return file;
}

// Legacy bare exports predate the envelope: `{ rules, modes, stats, events }`.
// They map to the config section (rules + modes) and, when present, the stats
// section with only per-domain rows (daily/hourly totals did not exist yet).
function normalizeLegacy(obj: Record<string, unknown>): BackupFile {
  const sections: BackupSection[] = ['config'];
  const data: BackupFile['data'] = {
    modes: rows<Mode>(obj.modes),
    rules: rows<Rule>(obj.rules),
    overrides: [],
  };
  if (Array.isArray(obj.stats)) {
    sections.push('stats');
    data.stats = rows<DomainStat>(obj.stats);
    data.dailyTotals = [];
    data.hourlyTotals = [];
  }
  return { app: 'cordontab', formatVersion: 0, exportedAt: 0, sections, data };
}

export function parseBackup(text: string): BackupFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BackupParseError('notJson');
  }
  if (!isRecord(raw)) throw new BackupParseError('notBackup');
  if (raw.app === 'cordontab') {
    const version = raw.formatVersion;
    if (typeof version !== 'number') throw new BackupParseError('notBackup');
    if (version > BACKUP_FORMAT_VERSION) throw new BackupParseError('tooNew');
    // Only formatVersion 1 exists so far; future versions get migrated here
    // (v1 -> v2 -> ...) before normalization.
    return normalizeV1(raw);
  }
  if (Array.isArray(raw.rules) && Array.isArray(raw.modes)) return normalizeLegacy(raw);
  throw new BackupParseError('notBackup');
}

// Restore semantics: per-section full replace inside one Dexie transaction —
// a failure rolls everything back, leaving the current data untouched.
// Config restore additionally reconciles references: rules whose mode is not
// in the backup are dropped, and a dangling activeModeId falls back to the
// first imported mode.
export async function applyBackup(backup: BackupFile): Promise<RestoreSummary> {
  const summary: RestoreSummary = { sections: backup.sections, modes: 0, rules: 0, droppedRules: 0, stats: 0 };

  if (backup.sections.includes('config')) {
    const modes = backup.data.modes ?? [];
    const modeIds = new Set(modes.map((m) => m.id));
    const rawRules = backup.data.rules ?? [];
    const rules = rawRules.filter((r) => typeof r.modeId === 'string' && modeIds.has(r.modeId));
    const overrides = (backup.data.overrides ?? []).filter(
      (o) => typeof o.modeId === 'string' && modeIds.has(o.modeId),
    );
    const imported = backup.data.settings ?? {};
    const activeModeId =
      typeof imported.activeModeId === 'string' && modeIds.has(imported.activeModeId)
        ? imported.activeModeId
        : (modes[0]?.id ?? '');
    const current = await getSettings();
    const settings: Settings = {
      ...current,
      activeModeId,
      trackingEnabled: imported.trackingEnabled ?? true,
      trackBackgroundWindows: imported.trackBackgroundWindows ?? false,
      debugEnabled: imported.debugEnabled ?? false,
      popupDebugTab: imported.popupDebugTab ?? false,
      // Imported config is already in the modern shape: migrations and preset
      // seeding must not run again, and the retention clock restarts here.
      presetsSeeded: true,
      actionsMigrated: true,
      rulesOwnedMigrated: true,
      lastCleanupAt: Date.now(),
      debugEventsGeneration: current.debugEventsGeneration,
    };
    await db.transaction('rw', [db.modes, db.rules, db.overrides, db.settings], async () => {
      await Promise.all([db.modes.clear(), db.rules.clear(), db.overrides.clear()]);
      await db.modes.bulkAdd(modes);
      await db.rules.bulkAdd(rules);
      await db.overrides.bulkAdd(overrides);
      await db.settings.put(settings);
    });
    summary.modes = modes.length;
    summary.rules = rules.length;
    summary.droppedRules = rawRules.length - rules.length;
  }

  if (backup.sections.includes('stats')) {
    const stats = backup.data.stats ?? [];
    const dailyTotals = backup.data.dailyTotals ?? [];
    const hourlyTotals = backup.data.hourlyTotals ?? [];
    await db.transaction('rw', [db.stats, db.dailyTotals, db.hourlyTotals], async () => {
      await Promise.all([db.stats.clear(), db.dailyTotals.clear(), db.hourlyTotals.clear()]);
      await db.stats.bulkAdd(stats);
      await db.dailyTotals.bulkAdd(dailyTotals);
      await db.hourlyTotals.bulkAdd(hourlyTotals);
    });
    summary.stats = stats.length;
  }

  return summary;
}

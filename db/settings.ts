import { db } from './dexie';
import type { Settings } from './types';

const DEFAULT_SETTINGS: Settings = {
  id: 'global',
  activeModeId: '',
  trackingEnabled: true,
  overrideMinutes: 15,
  lastCleanupAt: 0,
  debugEnabled: false,
  trackBackgroundWindows: false,
  debugEventsGeneration: 0,
  popupDebugTab: false,
  presetsSeeded: false,
  actionsMigrated: false,
};

export async function getSettings(): Promise<Settings> {
  const existing = await db.settings.get('global');
  if (existing) return { ...DEFAULT_SETTINGS, ...existing };
  await db.settings.add(DEFAULT_SETTINGS);
  return DEFAULT_SETTINGS;
}

export async function updateSettings(partial: Partial<Omit<Settings, 'id'>>): Promise<void> {
  await db.settings.update('global', partial);
}

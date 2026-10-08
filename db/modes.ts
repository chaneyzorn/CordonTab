import { db } from './dexie';
import type { Mode } from './types';

export async function getAllModes(): Promise<Mode[]> {
  return await db.modes.orderBy('order').toArray();
}

export async function getModeById(id: string): Promise<Mode | undefined> {
  return await db.modes.get(id);
}

export async function saveMode(mode: Mode): Promise<string> {
  await db.modes.put(mode);
  return mode.id;
}

export async function deleteMode(id: string): Promise<void> {
  await db.modes.delete(id);
}

export async function getActiveMode(): Promise<Mode | undefined> {
  return await db.modes.where('isActive').equals(1).first();
}

export async function setActiveMode(id: string): Promise<void> {
  await db.modes.toCollection().modify((mode) => {
    mode.isActive = mode.id === id;
  });
}

export async function resetPresets(presets: Mode[]): Promise<void> {
  await db.modes.bulkPut(presets);
}

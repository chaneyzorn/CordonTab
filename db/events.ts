import { db } from './dexie';
import type { EventRecord } from './types';

export async function logEvent(record: Omit<EventRecord, 'id'>): Promise<number> {
  return (await db.events.add(record as EventRecord))!;
}

export async function getEventsSince(timestamp: number): Promise<EventRecord[]> {
  return await db.events.where('timestamp').aboveOrEqual(timestamp).sortBy('timestamp');
}

export async function cleanupEventsBefore(timestamp: number): Promise<number> {
  return await db.events.where('timestamp').below(timestamp).delete();
}

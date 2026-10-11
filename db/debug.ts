import { db } from './dexie';
import { updateSettings } from './settings';
import type { DebugEvent, DebugEventType } from './types';

const DEBUG_EVENT_LIMIT = 5000;

export async function logDebugEvent(record: Omit<DebugEvent, 'id'>): Promise<number | undefined> {
  const settings = await db.settings.get('global');
  if (!settings?.debugEnabled) return undefined;

  const count = await db.debugEvents.count();
  if (count >= DEBUG_EVENT_LIMIT) {
    const oldest = await db.debugEvents.orderBy('timestamp').first();
    if (oldest?.id) await db.debugEvents.delete(oldest.id);
  }

  return (await db.debugEvents.add(record as DebugEvent))!;
}

// Fire-and-forget variant for instrumentation call sites.
export async function debug(record: Omit<DebugEvent, 'id'>): Promise<void> {
  await logDebugEvent(record).catch(() => {
    // ignore
  });
}

export async function getDebugEvents(limit = 100): Promise<DebugEvent[]> {
  return await db.debugEvents.orderBy('timestamp').reverse().limit(limit).toArray();
}

export async function getDebugEventsAfterId(afterId: number, limit: number): Promise<DebugEvent[]> {
  return await db.debugEvents.where('id').above(afterId).limit(limit).toArray();
}

export async function clearDebugEvents(): Promise<void> {
  await db.debugEvents.clear();
  await updateSettings({ debugEventsGeneration: Date.now() });
}

export async function getDebugEventCounts(): Promise<Record<DebugEventType | 'total', number>> {
  const all = await db.debugEvents.toArray();
  const counts: Record<string, number> = { total: all.length };
  for (const event of all) {
    counts[event.type] = (counts[event.type] || 0) + 1;
  }
  return counts as Record<DebugEventType | 'total', number>;
}

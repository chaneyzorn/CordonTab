import { db } from './dexie';
import type { DomainStat } from './types';

function getCompositeId(date: string, domain: string): [string, string] {
  return [date, domain];
}

export async function getStat(date: string, domain: string): Promise<DomainStat | undefined> {
  return await db.stats.get(getCompositeId(date, domain));
}

export async function addSeconds(date: string, domain: string, seconds: number, seenAt: number): Promise<void> {
  if (seconds <= 0) return;
  const id = getCompositeId(date, domain);
  const existing = await db.stats.get(id);
  if (existing) {
    await db.stats.update(id, {
      totalSeconds: existing.totalSeconds + seconds,
      lastSeenAt: seenAt,
    });
  } else {
    await db.stats.add({
      id,
      date,
      domain,
      totalSeconds: seconds,
      openCount: 0,
      firstSeenAt: seenAt,
      lastSeenAt: seenAt,
    });
  }
}

export async function incrementOpenCount(date: string, domain: string, seenAt: number): Promise<void> {
  const id = getCompositeId(date, domain);
  const existing = await db.stats.get(id);
  if (existing) {
    await db.stats.update(id, {
      openCount: existing.openCount + 1,
      lastSeenAt: seenAt,
    });
  } else {
    await db.stats.add({
      id,
      date,
      domain,
      totalSeconds: 0,
      openCount: 1,
      firstSeenAt: seenAt,
      lastSeenAt: seenAt,
    });
  }
}

export async function getTopDomains(date: string, limit: number = 10): Promise<DomainStat[]> {
  return await db.stats
    .where('date')
    .equals(date)
    .sortBy('totalSeconds')
    .then((list) => list.reverse().slice(0, limit));
}

export async function deleteEmptyDomainStats(): Promise<number> {
  return await db.stats.where('domain').equals('').delete();
}

export async function cleanupStatsBefore(cutoffDate: string): Promise<number> {
  return await db.stats.where('date').below(cutoffDate).delete();
}

export async function getStatsForDateRange(startDate: string, endDate: string): Promise<DomainStat[]> {
  return await db.stats.where('date').between(startDate, endDate, true, true).toArray();
}

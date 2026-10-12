import { db } from './dexie';
import type { DailyTotal } from './types';

export async function getDailyTotal(date: string): Promise<DailyTotal | undefined> {
  return await db.dailyTotals.get(date);
}

export async function addDailyTotalSeconds(date: string, seconds: number): Promise<void> {
  if (seconds <= 0) return;
  const existing = await db.dailyTotals.get(date);
  if (existing) {
    await db.dailyTotals.update(date, {
      totalSeconds: existing.totalSeconds + seconds,
      updatedAt: Date.now(),
    });
  } else {
    await db.dailyTotals.add({ date, totalSeconds: seconds, updatedAt: Date.now() });
  }
}

export async function getDailyTotalsForRange(startDate: string, endDate: string): Promise<DailyTotal[]> {
  return await db.dailyTotals.where('date').between(startDate, endDate, true, true).toArray();
}

export async function cleanupDailyTotalsBefore(cutoffDate: string): Promise<number> {
  return await db.dailyTotals.where('date').below(cutoffDate).delete();
}

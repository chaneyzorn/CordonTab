import { db } from './dexie';
import type { HourlyTotal } from './types';

export async function addHourlyTotalSeconds(dateHour: string, seconds: number): Promise<void> {
  if (seconds <= 0) return;
  const existing = await db.hourlyTotals.get(dateHour);
  if (existing) {
    await db.hourlyTotals.update(dateHour, {
      totalSeconds: existing.totalSeconds + seconds,
      updatedAt: Date.now(),
    });
  } else {
    await db.hourlyTotals.add({ dateHour, totalSeconds: seconds, updatedAt: Date.now() });
  }
}

export async function getHourlyTotalsForDate(date: string): Promise<HourlyTotal[]> {
  return await db.hourlyTotals.where('dateHour').between(`${date} 00`, `${date} 23`, true, true).toArray();
}

export async function cleanupHourlyTotalsBefore(cutoffDate: string): Promise<number> {
  return await db.hourlyTotals.where('dateHour').below(`${cutoffDate} 00`).delete();
}

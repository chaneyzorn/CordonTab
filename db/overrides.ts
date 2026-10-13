import { db } from './dexie';
import type { Override } from './types';

export async function getAllOverrides(): Promise<Override[]> {
  return await db.overrides.toArray();
}

export async function getActiveOverride(domain: string, modeId: string): Promise<Override | undefined> {
  const now = Date.now();
  // Clean up expired overrides first
  await db.overrides.where('expiresAt').belowOrEqual(now).delete();
  return await db.overrides
    .where({ domain, modeId })
    .filter((o) => o.expiresAt > now)
    .first();
}

export async function hasActiveOverride(domain: string, modeId: string): Promise<boolean> {
  const override = await getActiveOverride(domain, modeId);
  return !!override;
}

export async function createOverride(
  domain: string,
  modeId: string,
  durationSeconds: number,
  url?: string,
): Promise<string> {
  const now = Date.now();
  const override: Override = {
    id: crypto.randomUUID(),
    domain,
    modeId,
    createdAt: now,
    expiresAt: now + durationSeconds * 1000,
    durationSeconds,
    url,
  };
  await db.overrides.put(override);
  return override.id;
}

export async function deleteOverride(id: string): Promise<void> {
  await db.overrides.delete(id);
}

export async function getNextOverrideExpiry(): Promise<number | undefined> {
  const next = await db.overrides.where('expiresAt').above(Date.now()).first();
  return next?.expiresAt;
}

export async function cleanupExpiredOverrides(): Promise<number> {
  const now = Date.now();
  return await db.overrides.where('expiresAt').belowOrEqual(now).delete();
}

export async function deleteOverridesForDomain(domain: string): Promise<void> {
  await db.overrides.where('domain').equals(domain).delete();
}

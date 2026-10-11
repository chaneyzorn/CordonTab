import { db } from './dexie';

// Best-effort display-name hint for other extensions' pages, captured from
// tab titles (no management permission). Best-effort by nature: a title may
// carry unread counts or session noise, so it is a display hint only, never
// part of a stats key.
export async function upsertExtName(id: string, name: string): Promise<void> {
  const trimmed = name.trim().slice(0, 64);
  if (!trimmed) return;
  const existing = await db.extNames.get(id);
  if (existing?.name === trimmed) return;
  await db.extNames.put({ id, name: trimmed, updatedAt: Date.now() });
}

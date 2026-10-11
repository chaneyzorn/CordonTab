import { db } from './dexie';
import type { Rule } from './types';

export async function getAllRules(): Promise<Rule[]> {
  return await db.rules.toArray();
}

export async function getRuleById(id: string): Promise<Rule | undefined> {
  return await db.rules.get(id);
}

export async function saveRule(rule: Rule): Promise<string> {
  await db.rules.put(rule);
  return rule.id;
}

export async function deleteRule(id: string): Promise<void> {
  await db.rules.delete(id);
}

export async function getEnabledRules(): Promise<Rule[]> {
  return await db.rules.where('enabled').equals(1).toArray();
}

export async function getRulesByMode(modeId: string): Promise<Rule[]> {
  return await db.rules.where('modeId').equals(modeId).toArray();
}

import type { Rule, MatchType } from '../db/types';
import { hasActiveSchedule } from './time';

export function globToRegex(pattern: string): RegExp {
  const escaped = pattern
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*/g, '.*')
    .replace(/\?/g, '.');
  return new RegExp(`^${escaped}$`, 'i');
}

export function matchesPattern(
  url: string,
  domain: string | undefined,
  matchType: MatchType,
  pattern: string,
): boolean {
  if (!pattern) return false;
  try {
    switch (matchType) {
      case 'domain': {
        const target = pattern.toLowerCase().replace(/^www\./, '');
        if (!domain) return false;
        return domain === target || domain.endsWith(`.${target}`);
      }
      case 'glob': {
        return globToRegex(pattern).test(url);
      }
      case 'regex': {
        return new RegExp(pattern, 'i').test(url);
      }
      default:
        return false;
    }
  } catch {
    return false;
  }
}

export interface MatchResult {
  matched: boolean;
  reason?: 'schedule' | 'limit' | 'always';
  rule?: Rule;
}

export function evaluateRule(
  rule: Rule,
  url: string,
  domain: string | undefined,
  usedSecondsToday: number,
  now: Date = new Date(),
): MatchResult {
  if (!rule.enabled) return { matched: false };
  if (!matchesPattern(url, domain, rule.matchType, rule.pattern)) return { matched: false };
  if (!hasActiveSchedule(rule.schedule, now)) return { matched: false };

  if (rule.dailyLimitSeconds && rule.dailyLimitSeconds > 0 && usedSecondsToday >= rule.dailyLimitSeconds) {
    return { matched: true, reason: 'limit', rule };
  }

  // Rules without a limit block whenever they are active: inside their schedule
  // window, or all day when no window is configured.
  if (!rule.dailyLimitSeconds || rule.dailyLimitSeconds <= 0) {
    const hasWindow = !!rule.schedule && rule.schedule.length > 0;
    return { matched: true, reason: hasWindow ? 'schedule' : 'always', rule };
  }

  return { matched: false };
}

// An allow rule is an exception: while it is active (inside its schedule and
// under its daily limit, when configured), no intervention rule applies. Once
// its limit is exhausted or its window ends, blocking rules take over again.
export function findAllowRule(
  rules: Rule[],
  url: string,
  domain: string | undefined,
  usedSecondsToday: number,
  now: Date = new Date(),
): Rule | undefined {
  for (const rule of rules) {
    if (rule.action !== 'allow' || !rule.enabled) continue;
    if (!matchesPattern(url, domain, rule.matchType, rule.pattern)) continue;
    if (!hasActiveSchedule(rule.schedule, now)) continue;
    if (rule.dailyLimitSeconds && rule.dailyLimitSeconds > 0 && usedSecondsToday >= rule.dailyLimitSeconds) continue;
    return rule;
  }
  return undefined;
}

export function findBlockingResult(
  rules: Rule[],
  url: string,
  domain: string | undefined,
  usedSecondsToday: number,
  now: Date = new Date(),
): MatchResult | undefined {
  for (const rule of rules) {
    if (rule.action === 'allow') continue;
    const result = evaluateRule(rule, url, domain, usedSecondsToday, now);
    if (result.matched) return result;
  }
  return undefined;
}

export function findBlockingRule(
  rules: Rule[],
  url: string,
  domain: string | undefined,
  usedSecondsToday: number,
  now: Date = new Date(),
): Rule | undefined {
  return findBlockingResult(rules, url, domain, usedSecondsToday, now)?.rule;
}

export interface DormantResult {
  rule: Rule;
  reason: 'schedule' | 'limit';
}

// A blocking-type rule that matches the URL but is currently inert: now is
// outside its schedule window, or its daily budget is not yet exhausted. The
// popup surfaces this so "allowed" is explainable instead of looking
// rule-less (and so the block button is not offered when it would no-op).
export function findDormantBlockingRule(
  rules: Rule[],
  url: string,
  domain: string | undefined,
  usedSecondsToday: number,
  now: Date = new Date(),
): DormantResult | undefined {
  for (const rule of rules) {
    if (rule.action === 'allow' || rule.action === 'warn' || rule.action === 'delay') continue;
    if (!rule.enabled) continue;
    if (!matchesPattern(url, domain, rule.matchType, rule.pattern)) continue;
    if (!hasActiveSchedule(rule.schedule, now)) return { rule, reason: 'schedule' };
    if (rule.dailyLimitSeconds && rule.dailyLimitSeconds > 0 && usedSecondsToday < rule.dailyLimitSeconds) {
      return { rule, reason: 'limit' };
    }
  }
  return undefined;
}

// --- Provenance probe -------------------------------------------------------
//
// Every popup interaction decision depends on WHERE the current state comes
// from: a precise rule (written for a specific site) or a catch-all rule
// (blocks everything, e.g. the '*' rule of a whitelist-style mode). Deleting
// a precise rule is a targeted, meaningful action; deleting a catch-all would
// un-block the whole mode and is never offered.
//
// The probe is a canary URL instead of a pattern-shape heuristic: glob syntax
// like '*://*.reddit.com/*' looks like a wildcard but is precise in meaning.
// If the rule matches an arbitrary unrelated domain, it is a catch-all.
const CANARY_URL = 'https://cordontab-canary.invalid/';
const CANARY_DOMAIN = 'cordontab-canary.invalid';

export function isCatchAllRule(rule: Rule): boolean {
  return matchesPattern(CANARY_URL, CANARY_DOMAIN, rule.matchType, rule.pattern);
}

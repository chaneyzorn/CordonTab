import {
  debug,
  getRulesByMode,
  getModeById,
  getSettings,
  saveRule,
  deleteRule,
  createOverride,
  getActiveOverride,
  deleteOverride,
} from '../db';
import { reevaluateActiveTabs } from './tracker';
import { matchesPattern } from '../utils/matcher';
import type { MatchType } from '../db/types';

function matchesDomainRule(matchType: MatchType, pattern: string, domain: string): boolean {
  const sampleUrl = `https://${domain}/`;
  return matchesPattern(sampleUrl, domain, matchType, pattern);
}

export async function quickBlockDomain(domain: string): Promise<void> {
  const settings = await getSettings();
  const mode = await getModeById(settings.activeModeId);
  if (!mode || !domain) return;

  const rules = await getRulesByMode(mode.id);

  // An explicit block must win: drop any allow rules matching this domain so
  // their exception precedence cannot silently defeat the block.
  const allowRules = rules.filter((r) => r.action === 'allow' && matchesDomainRule(r.matchType, r.pattern, domain));
  for (const rule of allowRules) {
    await deleteRule(rule.id);
  }

  // Reuse any blocking-type rule this mode already has for the domain — even a
  // disabled one — instead of creating a duplicate.
  const existingRule = rules.find(
    (r) =>
      r.action !== 'warn' &&
      r.action !== 'delay' &&
      r.action !== 'allow' &&
      r.matchType === 'domain' &&
      r.pattern.toLowerCase() === domain.toLowerCase(),
  );

  if (existingRule) {
    if (!existingRule.enabled) {
      existingRule.enabled = true;
      await saveRule(existingRule);
      await debug({
        type: 'rule',
        timestamp: Date.now(),
        domain,
        details: `Disabled block rule re-enabled in mode "${mode.name}".`,
      });
    }
    // Already blocked in current mode
    await reevaluateActiveTabs();
    return;
  }

  await saveRule({
    id: crypto.randomUUID(),
    modeId: mode.id,
    name: `Block ${domain}`,
    enabled: true,
    matchType: 'domain',
    pattern: domain,
    action: 'overlay',
  });

  await debug({
    type: 'rule',
    timestamp: Date.now(),
    domain,
    details: `Quick-block rule added to mode "${mode.name}".`,
  });

  await reevaluateActiveTabs();
}

export async function quickAllowDomain(domain: string): Promise<void> {
  const settings = await getSettings();
  const mode = await getModeById(settings.activeModeId);
  if (!mode || !domain) return;

  const rules = await getRulesByMode(mode.id);

  // Reuse an existing allow rule for the domain (re-enabling it if needed)
  // instead of creating a duplicate.
  const existingRule = rules.find(
    (r) => r.action === 'allow' && r.matchType === 'domain' && r.pattern.toLowerCase() === domain.toLowerCase(),
  );

  if (existingRule) {
    if (!existingRule.enabled) {
      existingRule.enabled = true;
      await saveRule(existingRule);
    }
  } else {
    await saveRule({
      id: crypto.randomUUID(),
      modeId: mode.id,
      name: `Allow ${domain}`,
      enabled: true,
      matchType: 'domain',
      pattern: domain,
      action: 'allow',
    });
  }

  // A permanent allow supersedes any temporary override for the domain.
  const override = await getActiveOverride(domain, mode.id);
  if (override) {
    await deleteOverride(override.id);
  }

  await debug({
    type: 'rule',
    timestamp: Date.now(),
    domain,
    details: `Always-allow rule ${existingRule ? 'reused' : 'added'} in mode "${mode.name}".`,
  });

  await reevaluateActiveTabs();
}

export async function quickRemoveAllowDomain(domain: string): Promise<void> {
  const settings = await getSettings();
  const mode = await getModeById(settings.activeModeId);
  if (!mode || !domain) return;

  const rules = await getRulesByMode(mode.id);
  const allowRules = rules.filter((r) => r.action === 'allow' && matchesDomainRule(r.matchType, r.pattern, domain));
  for (const rule of allowRules) {
    await deleteRule(rule.id);
  }

  await debug({
    type: 'rule',
    timestamp: Date.now(),
    domain,
    details: `Removed ${allowRules.length} allow rule(s) from mode "${mode.name}".`,
  });

  await reevaluateActiveTabs();
}

export async function quickOverrideDomain(domain: string, seconds: number): Promise<void> {
  const settings = await getSettings();
  const mode = await getModeById(settings.activeModeId);
  if (!mode || !domain) return;

  await createOverride(domain, mode.id, seconds);
  await debug({
    type: 'allowOverride',
    timestamp: Date.now(),
    domain,
    details: `Quick override granted for ${seconds}s in mode "${mode.name}".`,
  });

  await reevaluateActiveTabs();
}

export async function cancelOverride(domain: string): Promise<void> {
  const settings = await getSettings();
  const mode = await getModeById(settings.activeModeId);
  if (!mode || !domain) return;

  const override = await getActiveOverride(domain, mode.id);
  if (!override) {
    await reevaluateActiveTabs();
    return;
  }

  await deleteOverride(override.id);
  await debug({
    type: 'allowOverride',
    timestamp: Date.now(),
    domain,
    details: `Override cancelled in mode "${mode.name}".`,
  });

  await reevaluateActiveTabs();
}

export async function quickRemoveDomainFromMode(domain: string): Promise<void> {
  const settings = await getSettings();
  const mode = await getModeById(settings.activeModeId);
  if (!mode || !domain) return;

  // Rules are exclusive sub-resources of their mode, so removing the matching
  // rules from the mode means deleting them.
  const rules = await getRulesByMode(mode.id);
  const matchingRules = rules.filter((r) => matchesDomainRule(r.matchType, r.pattern, domain));
  for (const rule of matchingRules) {
    await deleteRule(rule.id);
  }

  // Also clear any active override for this domain so the site is truly allowed
  const override = await getActiveOverride(domain, mode.id);
  if (override) {
    await deleteOverride(override.id);
  }

  await debug({
    type: 'rule',
    timestamp: Date.now(),
    domain,
    details: `Removed ${matchingRules.length} rule(s) from mode "${mode.name}"${override ? ' and cleared the active override' : ''}.`,
  });

  await reevaluateActiveTabs();
}

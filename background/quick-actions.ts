import {
  debug,
  getAllRules,
  getModeById,
  getSettings,
  saveMode,
  saveRule,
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

  const rules = await getAllRules();

  // Look for any existing enabled blocking-type rule matching this domain, even
  // if it was previously removed from the current mode. Reusing it avoids duplicates.
  const existingRule = rules.find(
    (r) =>
      r.enabled &&
      r.action !== 'warn' &&
      r.action !== 'delay' &&
      r.matchType === 'domain' &&
      r.pattern.toLowerCase() === domain.toLowerCase()
  );

  if (existingRule) {
    if (mode.ruleIds.includes(existingRule.id)) {
      // Already blocked in current mode
      await reevaluateActiveTabs();
      return;
    }

    // Reuse existing rule by adding it back to the current mode
    mode.ruleIds.push(existingRule.id);
    await saveMode(mode);

    await debug({
      type: 'debugToggled',
      timestamp: Date.now(),
      domain,
      details: `existing block rule reused in mode "${mode.name}"`,
    });
  } else {
    // Create new rule and add to current mode
    const ruleId = crypto.randomUUID();
    await saveRule({
      id: ruleId,
      name: `Block ${domain}`,
      enabled: true,
      matchType: 'domain',
      pattern: domain,
      action: 'overlay',
    });

    mode.ruleIds.push(ruleId);
    await saveMode(mode);

    await debug({
      type: 'debugToggled',
      timestamp: Date.now(),
      domain,
      details: `quick block added to mode "${mode.name}"`,
    });
  }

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
    details: `quick override ${seconds}s in mode "${mode.name}"`,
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
    type: 'debugToggled',
    timestamp: Date.now(),
    domain,
    details: `override cancelled in mode "${mode.name}"`,
  });

  await reevaluateActiveTabs();
}

export async function quickRemoveDomainFromMode(domain: string): Promise<void> {
  const settings = await getSettings();
  const mode = await getModeById(settings.activeModeId);
  if (!mode || !domain) return;

  const rules = await getAllRules();
  const matchingRuleIds = rules
    .filter(
      (r) =>
        r.enabled &&
        mode.ruleIds.includes(r.id) &&
        matchesDomainRule(r.matchType, r.pattern, domain)
    )
    .map((r) => r.id);

  if (matchingRuleIds.length > 0) {
    mode.ruleIds = mode.ruleIds.filter((id) => !matchingRuleIds.includes(id));
    await saveMode(mode);
  }

  // Also clear any active override for this domain so the site is truly allowed
  const override = await getActiveOverride(domain, mode.id);
  if (override) {
    await deleteOverride(override.id);
  }

  await debug({
    type: 'debugToggled',
    timestamp: Date.now(),
    domain,
    details: `rules removed from mode "${mode.name}"${override ? ' and override cleared' : ''}`,
  });

  await reevaluateActiveTabs();
}

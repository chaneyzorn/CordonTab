import { logEvent, debug, getStat, getAllRules, getRuleById, getModeById, getSettings, hasActiveOverride } from '../db';
import { state } from './state';
import type { Rule } from '../db/types';
import { getDomain, isChromeInternalUrl } from '../utils/domain';
import { dateString, formatDuration } from '../utils/time';
import { findBlockingResult, findAllowRule } from '../utils/matcher';
import type { MatchResult } from '../utils/matcher';
import { sendTabMessage } from '../utils/messaging';
import type { BlockMessage, AllowMessage } from '../utils/messaging';

// Delivers BLOCK/ALLOW to a tab, and if there is no live receiver (the page
// still runs a content script orphaned by an extension reload), re-injects
// the content script. The fresh script proactively sends EVALUATE_TAB on
// startup, so the state is pulled again without re-sending the message here.
async function deliverToTab(
  tabId: number,
  message: BlockMessage | AllowMessage,
  context?: { url?: string; domain?: string },
): Promise<void> {
  try {
    await sendTabMessage(tabId, message);
  } catch {
    try {
      await chrome.scripting.executeScript({
        target: { tabId },
        files: ['content-scripts/content.js'],
      });
      await debug({
        type: 'lifecycle',
        timestamp: Date.now(),
        tabId,
        url: context?.url,
        domain: context?.domain,
        details:
          'Content script re-injected after message delivery failed; the previous script was orphaned by an extension reload.',
      });
    } catch {
      // chrome:// pages, discarded tabs, etc. cannot be injected; ignore.
    }
  }
}

interface UrlEvaluation {
  modeName: string;
  result: MatchResult;
  usedSeconds: number;
}

// Shared pre-load evaluation used both by navigation interception
// (block/redirect/delay) and by content-script tab evaluation (overlay/warn).
async function evaluateUrl(url: string, domain: string): Promise<UrlEvaluation | undefined> {
  const settings = await getSettings();
  const mode = await getModeById(settings.activeModeId);
  if (!mode) return undefined;

  if (await hasActiveOverride(domain, mode.id)) return undefined;

  const rules = await getAllRules();
  const activeRules = rules.filter((r) => r.modeId === mode.id && r.enabled);
  const stat = await getStat(dateString(Date.now()), domain);
  const usedSeconds = stat?.totalSeconds || 0;

  // allow rules are exceptions: an active one exempts the site entirely.
  if (findAllowRule(activeRules, url, domain, usedSeconds)) return undefined;

  const result = findBlockingResult(activeRules, url, domain, usedSeconds);
  if (!result?.rule) return undefined;

  return { modeName: mode.name, result, usedSeconds };
}

function buildInterceptPageUrl(
  page: 'blocked' | 'delay',
  from: string,
  domain: string,
  rule: Rule,
  modeName: string,
  reason: string,
  usedSeconds: number,
): string {
  const params = new URLSearchParams({ from, domain, rule: rule.name, mode: modeName, reason });
  params.set('used', String(Math.round(usedSeconds)));
  if (rule.dailyLimitSeconds) params.set('limit', String(rule.dailyLimitSeconds));
  if (page === 'delay') params.set('seconds', String(rule.delaySeconds || 10));
  if (page === 'blocked' && rule.allowOverride === false) params.set('noOverride', '1');
  return chrome.runtime.getURL(`${page}.html?${params.toString()}`);
}

// Records a one-shot pass so the navigation back from the delay gate to the
// original URL is not intercepted again.
export function grantDelayPass(tabId: number, url: string): void {
  state.delayPasses.set(tabId, { url, at: Date.now() });
  debug({
    type: 'block',
    timestamp: Date.now(),
    tabId,
    url,
    domain: getDomain(url) || undefined,
    details: 'Delay gate passed; the original URL is allowed through once.',
  }).catch(() => {});
}

// Intercepts navigations before any bytes are fetched. 'block', 'redirect' and
// 'delay' actions are enforced here so the original page never loads.
export async function handleBeforeNavigate(tabId: number, url: string): Promise<void> {
  if (!/^https?:\/\//.test(url)) return;
  const domain = getDomain(url);
  if (!domain) return;

  const evaluated = await evaluateUrl(url, domain);
  if (!evaluated) return;

  const rule = evaluated.result.rule!;
  if (rule.action === 'warn' || rule.action === 'overlay') return;

  let target: string;
  if (rule.action === 'delay') {
    const pass = state.delayPasses.get(tabId);
    if (pass && pass.url === url && Date.now() - pass.at < 15000) {
      state.delayPasses.delete(tabId);
      return;
    }
    target = buildInterceptPageUrl(
      'delay',
      url,
      domain,
      rule,
      evaluated.modeName,
      evaluated.result.reason ?? 'schedule',
      evaluated.usedSeconds,
    );
  } else if (rule.action === 'redirect' && rule.redirectUrl) {
    // Loop guards: never redirect onto the URL being navigated to, and never
    // bounce a tab to the same target twice within a short window.
    if (url === rule.redirectUrl) return;
    const recent = state.recentRedirects.get(tabId);
    if (recent && recent.url === rule.redirectUrl && Date.now() - recent.at < 3000) return;
    state.recentRedirects.set(tabId, { url: rule.redirectUrl, at: Date.now() });
    target = rule.redirectUrl;
  } else {
    target = buildInterceptPageUrl(
      'blocked',
      url,
      domain,
      rule,
      evaluated.modeName,
      evaluated.result.reason ?? 'schedule',
      evaluated.usedSeconds,
    );
  }

  await chrome.tabs.update(tabId, { url: target }).catch(() => {});
  state.blockedTabs.set(tabId, rule.id);
  await logEvent({ type: 'block', timestamp: Date.now(), tabId, url, domain });
  await debug({
    type: 'block',
    timestamp: Date.now(),
    tabId,
    url,
    domain,
    details: `Navigation intercepted by rule "${rule.name}" (action: ${rule.action}).`,
  });
}

export async function evaluateAndNotify(
  tabId: number,
  url: string | undefined,
  domain: string | undefined,
): Promise<Rule | undefined> {
  if (!domain || !url || isChromeInternalUrl(url)) {
    await sendAllow(tabId, { url, domain });
    return undefined;
  }

  const evaluated = await evaluateUrl(url, domain);
  const blockingRule = evaluated?.result.rule;
  if (evaluated && blockingRule) {
    // delay is entry friction enforced at navigation time only; once the user
    // is past the gate, periodic re-evaluation must not re-gate them.
    if (blockingRule.action === 'delay') {
      await sendAllow(tabId, { url, domain });
      return undefined;
    }
    // block/redirect are enforced at navigation time; if such a rule matches
    // here (e.g. SPA in-page navigation), hard-redirect the tab instead of
    // showing in-page UI.
    if (blockingRule.action === 'block' || blockingRule.action === 'redirect') {
      await handleBeforeNavigate(tabId, url);
      return blockingRule;
    }
    const message: BlockMessage = {
      type: 'BLOCK',
      rule: blockingRule,
      domain,
      usedSeconds: evaluated.usedSeconds,
      limitSeconds: blockingRule.dailyLimitSeconds,
      modeName: evaluated.modeName,
      reason: evaluated.result.reason ?? 'schedule',
      allowOverride: blockingRule.allowOverride,
    };
    await deliverToTab(tabId, message, { url, domain });
    if (state.blockedTabs.get(tabId) !== blockingRule.id) {
      state.blockedTabs.set(tabId, blockingRule.id);
      await logEvent({ type: 'block', timestamp: Date.now(), tabId, url, domain });
      await debug({
        type: 'block',
        timestamp: Date.now(),
        tabId,
        url,
        domain,
        details: `Rule "${blockingRule.name}" applied (${blockingRule.action}); usage today ${formatDuration(evaluated.usedSeconds)}, ${blockingRule.dailyLimitSeconds ? `limit ${formatDuration(blockingRule.dailyLimitSeconds)}` : 'no limit'}.`,
      });
    }
    return blockingRule;
  } else {
    await sendAllow(tabId, { url, domain });
    return undefined;
  }
}

async function sendAllow(tabId: number, context?: { url?: string; domain?: string }): Promise<void> {
  const previousRuleId = state.blockedTabs.get(tabId);
  state.blockedTabs.delete(tabId);
  const message: AllowMessage = { type: 'ALLOW' };
  await deliverToTab(tabId, message, context);
  if (previousRuleId) {
    const previousRule = await getRuleById(previousRuleId);
    await debug({
      type: 'block',
      timestamp: Date.now(),
      tabId,
      url: context?.url,
      domain: context?.domain,
      details: `Site unblocked${previousRule ? ` (previously enforced by rule "${previousRule.name}")` : ''}.`,
    });
  }
}

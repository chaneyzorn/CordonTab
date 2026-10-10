import { matchesPattern, evaluateRule, findBlockingRule } from '../utils/matcher.ts';
import { getDomain, getDomainLabel, getDomainDisplayI18nKey } from '../utils/domain.ts';
import type { Rule } from '../db/types.ts';

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

// Domain matching
assert(matchesPattern('https://www.youtube.com/watch', 'youtube.com', 'domain', 'youtube.com'), 'domain match');
assert(matchesPattern('https://m.youtube.com/watch', 'm.youtube.com', 'domain', 'youtube.com'), 'domain submatch');
assert(!matchesPattern('https://youtubekids.com', 'youtubekids.com', 'domain', 'youtube.com'), 'domain no false match');

// Glob matching
assert(matchesPattern('https://www.reddit.com/r/test', 'reddit.com', 'glob', '*://*.reddit.com/*'), 'glob match');
assert(!matchesPattern('https://www.reddit.com', 'reddit.com', 'glob', '*://*.reddit.com/*'), 'glob no match');

// Regex matching
assert(matchesPattern('https://news.ycombinator.com', 'ycombinator.com', 'regex', 'news\\.ycombinator\\.com'), 'regex match');

// Rule with schedule only
const scheduleRule: Rule = {
  id: 'r1',
  name: 'Work block',
  enabled: true,
  matchType: 'domain',
  pattern: 'youtube.com',
  action: 'block',
  schedule: [{ days: [1, 2, 3, 4, 5], start: '00:00', end: '23:59' }],
};
const scheduledAt = new Date('2026-10-07T12:00:00'); // Wednesday
const result = evaluateRule(scheduleRule, 'https://youtube.com', 'youtube.com', 0, scheduledAt);
assert(result.matched && result.reason === 'schedule', 'schedule block');

// Rule with limit
const limitRule: Rule = {
  id: 'r2',
  name: 'Limit',
  enabled: true,
  matchType: 'domain',
  pattern: 'youtube.com',
  action: 'block',
  dailyLimitSeconds: 3600,
};
assert(!evaluateRule(limitRule, 'https://youtube.com', 'youtube.com', 100).matched, 'under limit');
assert(evaluateRule(limitRule, 'https://youtube.com', 'youtube.com', 3600).matched, 'at limit');

// findBlockingRule
const found = findBlockingRule([scheduleRule], 'https://youtube.com', 'youtube.com', 0, scheduledAt);
assert(found?.id === 'r1', 'find blocking rule');

// Localhost / private IP port handling
assert(getDomain('http://localhost:3000/') === 'localhost:3000', 'localhost with port');
assert(getDomain('http://127.0.0.1:8080/') === '127.0.0.1:8080', '127.0.0.1 with port');
assert(getDomain('http://192.168.1.10:5000/') === '192.168.1.10:5000', 'private IP with port');
assert(getDomain('http://10.0.0.5:9000/') === '10.0.0.5:9000', '10.x IP with port');
assert(getDomain('http://172.20.0.1:4000/') === '172.20.0.1:4000', '172.16-31 IP with port');
assert(getDomain('http://localhost/') === 'localhost', 'localhost without port');
assert(getDomain('http://127.0.0.1/') === '127.0.0.1', '127.0.0.1 without port');
assert(getDomain('http://example.com:8080/') === 'example.com', 'public domain ignores port');
assert(getDomain('https://example.com/') === 'example.com', 'public domain without port');

// Labels and display names for local services
assert(getDomainLabel('http://127.0.0.1:3000/') === '127.0.0.1:3000', 'label for local service');
assert(getDomainDisplayI18nKey('http://127.0.0.1:3000/') === undefined, 'local service uses raw domain display');
assert(getDomainDisplayI18nKey('chrome://newtab/') === 'pageChromeNewtab', 'internal page gets display key');

console.log('Matcher smoke tests passed');

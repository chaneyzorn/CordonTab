import { matchesPattern, evaluateRule, findBlockingRule } from '../utils/matcher.ts';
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
const now = new Date();
now.setHours(12, 0, 0, 0);
const result = evaluateRule(scheduleRule, 'https://youtube.com', 'youtube.com', 0, now);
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
const found = findBlockingRule([scheduleRule], 'https://youtube.com', 'youtube.com', 0, now);
assert(found?.id === 'r1', 'find blocking rule');

console.log('Matcher smoke tests passed');

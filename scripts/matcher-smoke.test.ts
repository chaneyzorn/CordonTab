import { matchesPattern, evaluateRule, findBlockingRule, findAllowRule, isCatchAllRule } from '../utils/matcher.ts';
import {
  getDomain,
  getDomainLabel,
  getDomainDisplayI18nKey,
  getLabelDisplayI18nKey,
  getLabelKind,
} from '../utils/domain.ts';
import type { Rule } from '../db/types.ts';
import { MODE_IDS, PRESET_RULES } from '../utils/constants.ts';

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
assert(
  matchesPattern('https://news.ycombinator.com', 'ycombinator.com', 'regex', 'news\\.ycombinator\\.com'),
  'regex match',
);

// Rule with schedule only
const scheduleRule: Rule = {
  id: 'r1',
  modeId: 'm1',
  name: 'Work block',
  enabled: true,
  matchType: 'domain',
  pattern: 'youtube.com',
  action: 'overlay',
  schedule: [{ days: [1, 2, 3, 4, 5], start: '00:00', end: '23:59' }],
};
const scheduledAt = new Date('2026-10-07T12:00:00'); // Wednesday
const result = evaluateRule(scheduleRule, 'https://youtube.com', 'youtube.com', 0, scheduledAt);
assert(result.matched && result.reason === 'schedule', 'schedule block');

// Rule with limit
const limitRule: Rule = {
  id: 'r2',
  modeId: 'm1',
  name: 'Limit',
  enabled: true,
  matchType: 'domain',
  pattern: 'youtube.com',
  action: 'overlay',
  dailyLimitSeconds: 3600,
};
assert(!evaluateRule(limitRule, 'https://youtube.com', 'youtube.com', 100).matched, 'under limit');
assert(evaluateRule(limitRule, 'https://youtube.com', 'youtube.com', 3600).matched, 'at limit');

// findBlockingRule
const found = findBlockingRule([scheduleRule], 'https://youtube.com', 'youtube.com', 0, scheduledAt);
assert(found?.id === 'r1', 'find blocking rule');

// allow rules: exemption precedence over blocking rules
const allowRule: Rule = {
  id: 'a1',
  modeId: 'm1',
  name: 'Allow',
  enabled: true,
  matchType: 'domain',
  pattern: 'youtube.com',
  action: 'allow',
};
assert(
  findAllowRule([scheduleRule, allowRule], 'https://youtube.com', 'youtube.com', 0, scheduledAt)?.id === 'a1',
  'allow rule found',
);
// allow rules themselves never surface as blocking results; precedence
// (allow wins) is applied by callers via findAllowRule first.
assert(
  !findBlockingRule([allowRule], 'https://youtube.com', 'youtube.com', 0, scheduledAt),
  'allow rules are not blocking',
);

// allow rule with an exhausted daily limit falls back to blocking rules
const limitedAllowRule: Rule = { ...allowRule, id: 'a2', dailyLimitSeconds: 3600 };
assert(
  findAllowRule([limitedAllowRule], 'https://youtube.com', 'youtube.com', 100, scheduledAt)?.id === 'a2',
  'allow under limit',
);
assert(
  !findAllowRule([limitedAllowRule], 'https://youtube.com', 'youtube.com', 3600, scheduledAt),
  'allow exhausted at limit',
);

// disabled allow rule does not exempt
assert(
  !findAllowRule([{ ...allowRule, enabled: false }], 'https://youtube.com', 'youtube.com', 0, scheduledAt),
  'disabled allow ignored',
);

// Provenance probe (canary): precise vs catch-all
const preciseDomain: Rule = { ...allowRule, id: 'p1', pattern: 'youtube.com' };
const preciseGlob: Rule = { ...allowRule, id: 'p2', matchType: 'glob', pattern: '*://*.reddit.com/*' };
const catchAllGlob: Rule = { ...allowRule, id: 'c1', matchType: 'glob', pattern: '*://*/*' };
const catchAllRegex: Rule = { ...allowRule, id: 'c2', matchType: 'regex', pattern: '.*' };
assert(!isCatchAllRule(preciseDomain), 'domain rule is precise');
assert(!isCatchAllRule(preciseGlob), 'single-site glob is precise');
assert(isCatchAllRule(catchAllGlob), 'star glob is catch-all');
assert(isCatchAllRule(catchAllRegex), 'dot-star regex is catch-all');

// Zen is a preset composition of existing catch-all blocking and allow rules.
const zenRules = PRESET_RULES.filter((rule) => rule.modeId === MODE_IDS.ZEN);
const zenBlockAll = zenRules.find((rule) => rule.id === 'zen-block-all');
assert(zenBlockAll && isCatchAllRule(zenBlockAll), 'Zen blocks every site by default');
assert(
  findAllowRule(zenRules, 'https://en.wikipedia.org/wiki/Zen', 'en.wikipedia.org', 0, scheduledAt)?.id ===
    'zen-allow-wikipedia',
  'Zen allows its Wikipedia exception',
);
assert(
  !findAllowRule(zenRules, 'https://example.com/', 'example.com', 0, scheduledAt) &&
    findBlockingRule(zenRules, 'https://example.com/', 'example.com', 0, scheduledAt)?.id === 'zen-block-all',
  'Zen blocks sites outside its allowlist',
);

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

// blob:/filesystem: URLs resolve to their inner origin
assert(
  getDomain('blob:http://127.0.0.1:18097/cb3870de-6981-451d-96fb-d0ed0db02fed') === '127.0.0.1:18097',
  'blob URL resolves to inner origin with port',
);
assert(
  getDomain('blob:https://www.youtube.com/9c5b51f2-3f7d-4b9a-9c1e-3e2f1a0b1c2d') === 'youtube.com',
  'blob URL resolves to inner origin domain',
);
assert(
  getDomain('filesystem:https://example.com/temporary/file.txt') === 'example.com',
  'filesystem URL resolves to inner origin',
);
assert(getDomain('blob:chrome://newtab/x') === undefined, 'blob of internal page has no domain');

// Special-path labels: distinguishability lives in the storage key,
// readability in the display layer
assert(
  getDomainLabel('chrome-extension://himokcjfbeklmibjockobblhdpbifdja/options.html') ===
    'chrome-extension:himokcjfbeklmibjockobblhdpbifdja',
  'extension page keys by extension id',
);
assert(getDomainLabel('edge://newtab/') === 'chrome-newtab', 'edge page shares the chrome- key family');
assert(getDomainLabel('devtools://devtools/bundled/inspector.html') === 'devtools', 'devtools gets its own key');
assert(
  getDomainLabel('chrome-untrusted://new-tab-page/') === 'chrome-untrusted-new-tab-page',
  'chrome-untrusted parses its page name',
);
assert(getDomainLabel('view-source:https://www.youtube.com/') === 'youtube.com', 'view-source attributes inner domain');
assert(
  getDomainLabel('view-source:chrome://newtab/') === 'chrome-newtab',
  'view-source of an internal page recurses to the inner label',
);
assert(
  getDomainDisplayI18nKey('devtools://devtools/bundled/inspector.html') === 'pageDevtools',
  'devtools display key',
);
assert(
  getDomainDisplayI18nKey('chrome-extension://himokcjfbeklmibjockobblhdpbifdja/options.html') === 'pageChromeExtension',
  'other extension page display falls back to the generic key',
);
assert(
  getLabelDisplayI18nKey('chrome-extension:himokcjfbeklmibjockobblhdpbifdja') === 'pageChromeExtension',
  'label-only display resolves the extension fallback key',
);
assert(getLabelDisplayI18nKey('devtools') === 'pageDevtools', 'label-only devtools display key');
assert(getLabelDisplayI18nKey('youtube.com') === undefined, 'real domains display raw');

// Label kinds drive the type icons next to display names
assert(getLabelKind('chrome-extension:himokcjfbeklmibjockobblhdpbifdja') === 'extension', 'extension kind');
assert(getLabelKind('chrome-extension') === 'extension', 'legacy extension label kind');
assert(getLabelKind('chrome-newtab') === 'internal', 'chrome page kind');
assert(getLabelKind('devtools') === 'internal', 'devtools kind');
assert(getLabelKind('local-file') === 'file', 'local file kind');
assert(getLabelKind('data-url') === 'data', 'data url kind');
assert(getLabelKind('youtube.com') === 'domain', 'real domain kind');

console.log('Matcher smoke tests passed');

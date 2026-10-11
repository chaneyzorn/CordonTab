import type { Mode, Rule } from '../db/types';

export const MODE_IDS = {
  WORK: 'work',
  LEISURE: 'leisure',
  FOCUS: 'focus',
} as const;

export const PRESET_MODES: Mode[] = [
  {
    id: MODE_IDS.WORK,
    name: 'modeWork',
    description: 'modeWorkDescription',
    type: 'preset',
    ruleIds: ['block-social', 'block-video-entertainment'],
    order: 0,
  },
  {
    id: MODE_IDS.LEISURE,
    name: 'modeLeisure',
    description: 'modeLeisureDescription',
    type: 'preset',
    ruleIds: ['limit-video-60'],
    order: 1,
  },
  {
    id: MODE_IDS.FOCUS,
    name: 'modeFocus',
    description: 'modeFocusDescription',
    type: 'preset',
    ruleIds: ['block-social', 'block-video-entertainment', 'block-news'],
    order: 2,
  },
];

export const PRESET_RULES: Rule[] = [
  {
    id: 'block-social',
    name: 'ruleBlockSocial',
    enabled: true,
    matchType: 'domain',
    pattern: 'x.com',
    action: 'overlay',
    schedule: [{ days: [1, 2, 3, 4, 5], start: '09:00', end: '18:00' }],
  },
  {
    id: 'block-video-entertainment',
    name: 'ruleBlockVideoEntertainment',
    enabled: true,
    matchType: 'domain',
    pattern: 'youtube.com',
    action: 'overlay',
    schedule: [{ days: [1, 2, 3, 4, 5], start: '09:00', end: '18:00' }],
  },
  {
    id: 'block-news',
    name: 'ruleBlockNews',
    enabled: true,
    matchType: 'glob',
    pattern: '*://*.reddit.com/*',
    action: 'overlay',
  },
  {
    id: 'limit-video-60',
    name: 'ruleLimitVideo60',
    enabled: true,
    matchType: 'domain',
    pattern: 'youtube.com',
    action: 'overlay',
    dailyLimitSeconds: 60 * 60,
  },
];

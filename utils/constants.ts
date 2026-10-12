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
    order: 0,
  },
  {
    id: MODE_IDS.LEISURE,
    name: 'modeLeisure',
    description: 'modeLeisureDescription',
    type: 'preset',
    order: 1,
  },
  {
    id: MODE_IDS.FOCUS,
    name: 'modeFocus',
    description: 'modeFocusDescription',
    type: 'preset',
    order: 2,
  },
];

// Rules are owned by exactly one mode; presets that conceptually appear in
// several modes are stored as one copy per mode.
//
// The samples double as a tour of the action vocabulary: Work uses delay
// (friction, not a wall) and schedule windows; Focus is strict and on-demand
// (no schedule, one rule refusing temporary overrides); Leisure keeps only a
// daily budget.
export const PRESET_RULES: Rule[] = [
  {
    id: 'work-block-social',
    modeId: MODE_IDS.WORK,
    name: 'ruleBlockSocial',
    enabled: true,
    matchType: 'domain',
    pattern: 'x.com',
    action: 'delay',
    schedule: [{ days: [1, 2, 3, 4, 5], start: '09:00', end: '18:00' }],
  },
  {
    id: 'work-block-video',
    modeId: MODE_IDS.WORK,
    name: 'ruleBlockVideoEntertainment',
    enabled: true,
    matchType: 'domain',
    pattern: 'youtube.com',
    action: 'overlay',
    schedule: [{ days: [1, 2, 3, 4, 5], start: '09:00', end: '18:00' }],
  },
  {
    id: 'leisure-limit-video',
    modeId: MODE_IDS.LEISURE,
    name: 'ruleLimitVideo60',
    enabled: true,
    matchType: 'domain',
    pattern: 'youtube.com',
    action: 'overlay',
    dailyLimitSeconds: 60 * 60,
  },
  {
    id: 'focus-block-social',
    modeId: MODE_IDS.FOCUS,
    name: 'ruleBlockSocial',
    enabled: true,
    matchType: 'domain',
    pattern: 'x.com',
    action: 'overlay',
  },
  {
    id: 'focus-block-video',
    modeId: MODE_IDS.FOCUS,
    name: 'ruleBlockVideoEntertainment',
    enabled: true,
    matchType: 'domain',
    pattern: 'youtube.com',
    action: 'overlay',
  },
  {
    id: 'focus-block-news',
    modeId: MODE_IDS.FOCUS,
    name: 'ruleBlockNews',
    enabled: true,
    matchType: 'domain',
    pattern: 'reddit.com',
    action: 'overlay',
    allowOverride: false,
  },
];

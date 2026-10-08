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
    description: 'Block social and entertainment sites during work hours.',
    type: 'preset',
    ruleIds: ['block-social', 'block-video-entertainment'],
    order: 0,
    isActive: true,
  },
  {
    id: MODE_IDS.LEISURE,
    name: 'modeLeisure',
    description: 'Relaxed mode with only daily time limits.',
    type: 'preset',
    ruleIds: ['limit-video-60'],
    order: 1,
    isActive: false,
  },
  {
    id: MODE_IDS.FOCUS,
    name: 'modeFocus',
    description: 'Block all distracting sites completely.',
    type: 'preset',
    ruleIds: ['block-social', 'block-video-entertainment', 'block-news'],
    order: 2,
    isActive: false,
  },
];

export const PRESET_RULES: Rule[] = [
  {
    id: 'block-social',
    name: 'Social Media',
    enabled: true,
    matchType: 'domain',
    pattern: 'x.com',
    action: 'block',
    schedule: [{ days: [1, 2, 3, 4, 5], start: '09:00', end: '18:00' }],
  },
  {
    id: 'block-video-entertainment',
    name: 'Video Entertainment',
    enabled: true,
    matchType: 'domain',
    pattern: 'youtube.com',
    action: 'block',
    schedule: [{ days: [1, 2, 3, 4, 5], start: '09:00', end: '18:00' }],
  },
  {
    id: 'block-news',
    name: 'News Sites',
    enabled: true,
    matchType: 'glob',
    pattern: '*://*.reddit.com/*',
    action: 'block',
  },
  {
    id: 'limit-video-60',
    name: 'Video Daily Limit',
    enabled: true,
    matchType: 'domain',
    pattern: 'youtube.com',
    action: 'block',
    dailyLimitSeconds: 60 * 60,
  },
];

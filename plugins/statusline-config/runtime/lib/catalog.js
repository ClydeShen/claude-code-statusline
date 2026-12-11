'use strict';

const { STYLES } = require('./theme.js');
const { BARS } = require('./bars.js');

const BASES = ['used', 'left'];

const MODULE_META = [
  {
    id: 'model',
    label: 'Model',
    description: 'Active model, with reasoning effort when the model reports one.',
    modes: ['full', 'name'],
    styles: [],
    bases: [],
    bars: [],
    extras: [],
    icon: false,
    aliases: false,
    fields: ['mode'],
  },
  {
    id: 'dir',
    label: 'Directory',
    description: 'Current folder. Links to the git remote in terminals that support links.',
    modes: ['name'],
    styles: STYLES,
    bases: [],
    bars: [],
    extras: [],
    icon: false,
    aliases: false,
    fields: ['style'],
  },
  {
    id: 'branch',
    label: 'Git branch',
    description: 'Checked-out branch, or the short commit when detached. Hidden outside git.',
    modes: ['name'],
    styles: STYLES,
    bases: [],
    bars: [],
    extras: [],
    icon: false,
    aliases: false,
    fields: ['style'],
  },
  {
    id: 'context',
    label: 'Context',
    description:
      'How much of the context window is used (or left), measured against the auto-compact point.',
    modes: ['bar', 'percent'],
    styles: STYLES,
    bases: BASES,
    bars: BARS,
    extras: [],
    icon: false,
    aliases: false,
    fields: ['mode', 'style', 'basis', 'bar'],
  },
  {
    id: 'cache',
    label: 'Cache hit rate',
    description:
      'Share of input tokens served from the prompt cache. Turn = latest response, Σ = whole session. Higher is cheaper and faster.',
    modes: ['both', 'turn', 'session'],
    styles: STYLES,
    bases: [],
    bars: [],
    extras: [],
    icon: false,
    aliases: false,
    fields: ['mode', 'style'],
  },
  {
    id: 'quota',
    label: 'Plan quota',
    description:
      "Your plan's rolling 5-hour limit (and optionally the weekly one), used or left, and when it resets. Hidden on API-key billing, where Claude Code reports no limits.",
    modes: ['5h+reset', '5h', '5h+7d', '5h+7d+reset', 'bar'],
    styles: STYLES,
    bases: BASES,
    bars: BARS,
    extras: [],
    icon: false,
    aliases: false,
    fields: ['mode', 'style', 'basis', 'bar'],
  },
  {
    id: 'account',
    label: 'Account',
    description:
      "Signed-in Claude account: the email's name part, the full email, an alias you set, or the profile name, optionally with the plan or organization. Hidden without a signed-in account.",
    modes: ['user', 'email', 'alias', 'display'],
    styles: STYLES,
    bases: [],
    bars: [],
    extras: ['off', 'plan', 'org'],
    icon: true,
    aliases: true,
    fields: ['mode', 'extra', 'icon', 'style'],
  },
  {
    id: 'slot',
    label: 'Project slot',
    description:
      'Text your project puts in .claude/statusline.json, one segment per entry. Hidden when the project has none.',
    modes: ['project'],
    styles: [],
    bases: [],
    bars: [],
    extras: [],
    icon: false,
    aliases: false,
    fields: [],
  },
];

const META_BY_ID = Object.fromEntries(MODULE_META.map((m) => [m.id, m]));

module.exports = { MODULE_META, META_BY_ID, BASES };

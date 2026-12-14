import type { Config, StatuslineModule, Style } from '../../types';
import { BARS, defOf } from './model';

const AUTO_SEP: Record<Style, string> = { symbol: ' ¦ ', emoji: ' | ', text: ' | ' };

export const separatorOf = (c: Config): string => {
  if (c.separator === 'space') return '   ';
  if (c.separator === 'dot') return c.style === 'text' ? ' - ' : ' • ';
  return AUTO_SEP[c.style];
};

export function barOf(name: string, value: number, style: Style): string {
  const set = BARS[name as keyof typeof BARS];
  if (name === 'braille' && style !== 'text') {
    const tenths = value * 6;
    const full = Math.floor(tenths / 60);
    const partial = full < 10 ? '⣀⣄⣤⣦⣶⣷'[Math.floor((tenths % 60) / 10)]! : '';
    return `[${'⣿'.repeat(full)}${partial}${'⣀'.repeat(10 - full - partial.length)}]`;
  }
  const { fill, empty } = style === 'text' && !set.isText ? BARS.ascii : set;
  const n = Math.floor(value / 10);
  return `[${fill.repeat(n)}${empty.repeat(10 - n)}]`;
}

const GLYPHS = {
  quota: { symbol: '▴ ', emoji: '⚡', text: '5h ' },
  reset: { symbol: '▾', emoji: '⏳', text: '~' },
  ctx: { symbol: 'ctx ', emoji: '🟢 ', text: 'ctx ' },
} as const;

const FIXED: Record<string, Record<string, Record<Style, string>>> = {
  model: {
    full: { symbol: '[Opus 5.5 - high]', emoji: '[Opus 5.5 - high]', text: '[Opus 5.5 - high]' },
    name: { symbol: '[Opus 5.5]', emoji: '[Opus 5.5]', text: '[Opus 5.5]' },
  },
  dir: {
    name: {
      symbol: '▸ claude-code-statusline',
      emoji: '📁 claude-code-statusline',
      text: 'claude-code-statusline',
    },
  },
  branch: { name: { symbol: '◦ main', emoji: '🌿 main', text: 'main' } },
  slot: { project: { symbol: '10/100', emoji: '10/100', text: '10/100' } },
  cache: {
    both: { symbol: '◊ 98% Σ95%', emoji: '♻️ 98% Σ95%', text: 'cache 98% s95%' },
    turn: { symbol: '◊ 98%', emoji: '♻️ 98%', text: 'cache 98%' },
    session: { symbol: '◊ Σ95%', emoji: '♻️ Σ95%', text: 'cache s95%' },
  },
};

const ACCOUNT_ICON: Record<Style, string> = { symbol: '▫ ', emoji: '👤 ', text: '' };
const ACCOUNT_NAME: Record<string, string> = {
  user: 'clyde',
  email: 'clyde@corp.com',
  alias: 'work',
  display: 'Clyde',
};
const ACCOUNT_EXTRA: Record<string, string> = { off: '', plan: 'Team', org: 'Acme' };

export type LiveAccount = {
  name: string;
  email: string;
  display: string;
  plan: string;
  org: string;
  alias: string;
};

const LIVE_NAME: Record<string, (a: LiveAccount) => string> = {
  user: (a) => a.name,
  email: (a) => a.email,
  alias: (a) => a.alias || a.name,
  display: (a) => a.display || a.name,
};
const LIVE_EXTRA: Record<string, (a: LiveAccount) => string> = {
  off: () => '',
  plan: (a) => a.plan,
  org: (a) => a.org,
};

function accountExample(m: StatuslineModule, live?: LiveAccount): string {
  const icon = m.icon ? ACCOUNT_ICON[m.style] : '';
  const name = live ? LIVE_NAME[m.mode]!(live) : ACCOUNT_NAME[m.mode];
  const extra = live ? LIVE_EXTRA[m.extra]!(live) : ACCOUNT_EXTRA[m.extra]!;
  return `${icon}${name}${extra && ` (${extra})`}`;
}

export function exampleOf(m: StatuslineModule, live?: LiveAccount): string {
  const { style, mode } = m;
  if (m.id === 'account') return accountExample(m, live);
  const word = m.basis === 'left' ? ' left' : '';
  if (m.id === 'context') {
    const v = m.basis === 'left' ? 64 : 36;
    return mode === 'percent'
      ? `${GLYPHS.ctx[style]}${v}%${word}`
      : `${barOf(m.bar, v, style)} ${v}%${word}`;
  }
  if (m.id === 'quota') {
    const q = GLYPHS.quota[style];
    const r = `${GLYPHS.reset[style]}1h12m`;
    const v = m.basis === 'left' ? 62 : 38;
    const w = m.basis === 'left' ? 88 : 12;
    if (mode === '5h') return `${q}${v}%${word}`;
    if (mode === '5h+7d') return `${q}${v}% 7d ${w}%${word}`;
    if (mode === '5h+7d+reset') return `${q}${v}% ${r} 7d ${w}%${word}`;
    if (mode === 'bar') return `${q}${barOf(m.bar, v, style)} ${v}%${word} ${r}`;
    return `${q}${v}%${word} ${r}`;
  }
  return FIXED[m.id]![mode]![style];
}

export function optionOf(m: StatuslineModule): string {
  const def = defOf(m.id);
  if (m.id === 'slot') return '1 entry';
  if (!def.hasStyle) return m.mode;
  return def.modes.length === 1 ? m.style : `${m.mode} · ${m.style}`;
}

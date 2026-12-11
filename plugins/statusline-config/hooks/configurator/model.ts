import type { Basis, Config, ModuleId, Separator, StatuslineModule, Style } from '../../types';

export const STYLES: readonly Style[] = ['symbol', 'emoji', 'text'];
export const SEPARATORS: readonly Separator[] = ['auto', 'space', 'dot'];
export const BASES: readonly Basis[] = ['used', 'left'];

export const BARS = {
  block: { fill: '█', empty: '░', isText: false },
  shade: { fill: '▓', empty: '░', isText: false },
  dot: { fill: '●', empty: '○', isText: false },
  parallelogram: { fill: '▰', empty: '▱', isText: false },
  braille: { fill: '⣿', empty: '⣀', isText: false },
  ascii: { fill: '#', empty: '.', isText: true },
  equals: { fill: '=', empty: ' ', isText: true },
} as const;
export const BAR_NAMES: readonly string[] = Object.keys(BARS);

export const EXTRAS: readonly string[] = ['off', 'plan', 'org'];
const ALIAS_MAX = 32;

export type Field = 'mode' | 'extra' | 'icon' | 'style' | 'basis' | 'bar' | 'alias';

export type ModuleDef = {
  id: ModuleId;
  label: string;
  description: string;
  enabled: boolean;
  modes: readonly string[];
  hasStyle: boolean;
  hasBasis: boolean;
  extras: readonly string[];
  hasIcon: boolean;
  hasAliases: boolean;
};

export const DEFS: readonly ModuleDef[] = [
  {
    id: 'model',
    label: 'Model',
    description: 'Active model, with reasoning effort when the model reports one.',
    enabled: true,
    modes: ['full', 'name'],
    hasStyle: false,
    hasBasis: false,
    extras: [],
    hasIcon: false,
    hasAliases: false,
  },
  {
    id: 'dir',
    label: 'Directory',
    description: 'Current folder. Links to the git remote in terminals that support links.',
    enabled: true,
    modes: ['name'],
    hasStyle: true,
    hasBasis: false,
    extras: [],
    hasIcon: false,
    hasAliases: false,
  },
  {
    id: 'branch',
    label: 'Git branch',
    description: 'Checked-out branch, or the short commit when detached. Hidden outside git.',
    enabled: true,
    modes: ['name'],
    hasStyle: true,
    hasBasis: false,
    extras: [],
    hasIcon: false,
    hasAliases: false,
  },
  {
    id: 'context',
    label: 'Context',
    description:
      'How much of the context window is used (or left), measured against the auto-compact point.',
    enabled: true,
    modes: ['bar', 'percent'],
    hasStyle: true,
    hasBasis: true,
    extras: [],
    hasIcon: false,
    hasAliases: false,
  },
  {
    id: 'cache',
    label: 'Cache hit rate',
    description:
      'Share of input tokens served from the prompt cache. Turn = latest response, Σ = whole session. Higher is cheaper and faster.',
    enabled: true,
    modes: ['both', 'turn', 'session'],
    hasStyle: true,
    hasBasis: false,
    extras: [],
    hasIcon: false,
    hasAliases: false,
  },
  {
    id: 'quota',
    label: 'Plan quota',
    description:
      "Your plan's rolling 5-hour limit (and optionally the weekly one), used or left, and when it resets. Hidden on API-key billing, where Claude Code reports no limits.",
    enabled: true,
    modes: ['5h+reset', '5h', '5h+7d', '5h+7d+reset', 'bar'],
    hasStyle: true,
    hasBasis: true,
    extras: [],
    hasIcon: false,
    hasAliases: false,
  },
  {
    id: 'account',
    label: 'Account',
    description:
      "Signed-in Claude account: the email's name part, the full email, an alias you set, or the profile name, optionally with the plan or organization. Hidden without a signed-in account.",
    enabled: false,
    modes: ['user', 'email', 'alias', 'display'],
    hasStyle: true,
    hasBasis: false,
    extras: EXTRAS,
    hasIcon: true,
    hasAliases: true,
  },
  {
    id: 'slot',
    label: 'Project slot',
    description:
      'Text your project puts in .claude/statusline.json, one segment per entry. Hidden when the project has none.',
    enabled: false,
    modes: ['project'],
    hasStyle: false,
    hasBasis: false,
    extras: [],
    hasIcon: false,
    hasAliases: false,
  },
];

export const defOf = (id: ModuleId): ModuleDef => DEFS.find((d) => d.id === id)!;

export const fieldsOf = (def: ModuleDef): Field[] => [
  ...(def.modes.length > 1 ? (['mode'] as const) : []),
  ...(def.extras.length ? (['extra'] as const) : []),
  ...(def.hasIcon ? (['icon'] as const) : []),
  ...(def.hasStyle ? (['style'] as const) : []),
  ...(def.hasBasis ? (['basis', 'bar'] as const) : []),
  ...(def.hasAliases ? (['alias'] as const) : []),
];

export const tabField = (def: ModuleDef): Field => (def.modes.length > 1 ? 'mode' : 'style');

type Stepped = Exclude<Field, 'icon' | 'alias'>;

const valuesOf = (def: ModuleDef, field: Stepped): readonly string[] => {
  switch (field) {
    case 'mode':
      return def.modes;
    case 'extra':
      return def.extras;
    case 'style':
      return STYLES;
    case 'basis':
      return BASES;
    case 'bar':
      return BAR_NAMES;
  }
};

export const aliasOf = (text: string): string =>
  Array.from(text.replace(/\p{Cc}/gu, '').trim())
    .slice(0, ALIAS_MAX)
    .join('')
    .trim();

function aliasesOf(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, string> = {};
  for (const [id, value] of Object.entries(raw)) {
    const alias = typeof value === 'string' ? aliasOf(value) : '';
    if (alias) out[id] = alias;
  }
  return out;
}

export type Account = {
  id: string;
  name: string;
  email: string;
  display: string;
  plan: string;
  org: string;
};
export const NO_ACCOUNT: Account = { id: '', name: '', email: '', display: '', plan: '', org: '' };

const textOf = (v: unknown): string => (typeof v === 'string' ? v : '');

const planOf = (type: string): string =>
  type
    .replace(/^claude_/, '')
    .split('_')
    .filter(Boolean)
    .map((w) => w[0]!.toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');

const orgOf = (name: string, email: string): string =>
  name.toLowerCase().includes(email.toLowerCase()) ? '' : name;

export function accountOf(text: string | undefined): Account {
  try {
    const a = (JSON.parse(stripBom(text ?? '')) as { oauthAccount?: Raw }).oauthAccount;
    if (typeof a?.emailAddress !== 'string' || !a.emailAddress) return NO_ACCOUNT;
    if (typeof a.accountUuid !== 'string' || !a.accountUuid) return NO_ACCOUNT;
    const email = a.emailAddress;
    return {
      id: a.accountUuid,
      name: email.split('@')[0]!,
      email,
      display: textOf(a.displayName),
      plan: planOf(textOf(a.organizationType)),
      org: orgOf(textOf(a.organizationName), email),
    };
  } catch {
    return NO_ACCOUNT;
  }
}

type Raw = Record<string, unknown>;
export type LegacyEnv = { model?: string; asciiBar?: string; account?: string };

const isStyle = (v: unknown): v is Style => STYLES.includes(v as Style);

const makeModule = (
  def: ModuleDef,
  enabled: boolean,
  given: Raw,
  inherit: Style,
): StatuslineModule => ({
  id: def.id,
  enabled,
  mode: def.modes.includes(given.mode as string) ? (given.mode as string) : def.modes[0]!,
  style: isStyle(given.style) ? given.style : inherit,
  basis: given.basis === 'left' ? 'left' : 'used',
  bar: BAR_NAMES.includes(given.bar as string) ? (given.bar as string) : 'block',
  extra: def.extras.includes(given.extra as string) ? (given.extra as string) : 'off',
  icon: given.icon === true,
  aliases: def.hasAliases ? aliasesOf(given.aliases) : {},
});

export const defaultConfig = (): Config => ({
  style: 'symbol',
  separator: 'auto',
  links: true,
  modules: DEFS.map((def) => makeModule(def, def.enabled, {}, 'symbol')),
});

function fromV1(id: string, preset: unknown): Raw {
  const p = typeof preset === 'string' ? preset : '';
  switch (id) {
    case 'model':
      return { mode: p };
    case 'dir':
    case 'branch':
    case 'account':
      return { style: p };
    case 'context':
      if (p === 'bar') return { mode: 'bar', style: 'symbol' };
      return p === 'emoji' || p === 'text' ? { mode: 'percent', style: p } : {};
    case 'cache':
      return { mode: p.replace(/-text$/, ''), style: p.endsWith('-text') ? 'text' : 'emoji' };
    case 'quota':
      return { mode: '5h+reset', style: p };
    default:
      return {};
  }
}

const stripBom = (s: string): string => (s.charCodeAt(0) === 0xfeff ? s.slice(1) : s);

const isFalsy = (v = ''): boolean => ['0', 'false', 'off', 'no'].includes(v.toLowerCase());
const isTruthy = (v = ''): boolean => ['1', 'true', 'on', 'yes'].includes(v.toLowerCase());

const legacyList = (env: LegacyEnv): Raw[] =>
  DEFS.map((def) => ({
    id: def.id,
    enabled:
      def.id === 'account'
        ? isTruthy(env.account)
        : def.enabled && !(def.id === 'model' && isFalsy(env.model)),
    mode: def.id === 'context' && isFalsy(env.asciiBar) ? 'percent' : def.modes[0],
  }));

export function normalize(text: string | undefined, env: LegacyEnv): Config {
  let raw: Raw = {};
  try {
    const parsed: unknown = JSON.parse(stripBom(text ?? ''));
    if (parsed && typeof parsed === 'object') raw = parsed as Raw;
  } catch {}
  const hasList = Array.isArray(raw.modules);
  const entries = (hasList ? raw.modules : legacyList(env)) as unknown[];
  const list = entries.filter((x): x is Raw => !!x && typeof x === 'object');
  const isV1 =
    hasList && (raw.version === 1 || (raw.version !== 2 && list.some((x) => 'preset' in x)));

  const style = !isV1 && isStyle(raw.style) ? raw.style : 'symbol';
  const separator =
    !isV1 && SEPARATORS.includes(raw.separator as Separator)
      ? (raw.separator as Separator)
      : 'auto';
  const links = !isV1 && raw.links !== undefined ? !!raw.links : true;

  const modules: StatuslineModule[] = [];
  for (const item of list) {
    const id = isV1 && item.id === 'remaining' ? 'quota' : item.id;
    const def = DEFS.find((d) => d.id === id);
    if (!def || modules.some((m) => m.id === def.id)) continue;
    const enabled = item.enabled === undefined ? true : !!item.enabled;
    modules.push(makeModule(def, enabled, isV1 ? fromV1(def.id, item.preset) : item, style));
  }
  for (const def of DEFS) {
    if (!modules.some((m) => m.id === def.id)) modules.push(makeModule(def, false, {}, style));
  }
  return { style, separator, links, modules };
}

export function serialize(config: Config): string {
  const modules = config.modules.map((m) => {
    const def = defOf(m.id);
    return {
      id: m.id,
      enabled: m.enabled,
      ...(def.modes.length > 1 && { mode: m.mode }),
      ...(def.hasStyle && { style: m.style }),
      ...(def.extras.length && { extra: m.extra }),
      ...(def.hasIcon && { icon: m.icon }),
      ...(def.hasBasis && { basis: m.basis, bar: m.bar }),
      ...(def.hasAliases && { aliases: m.aliases }),
    };
  });
  const { style, separator, links } = config;
  return JSON.stringify({ version: 2, style, separator, links, modules }, null, 2) + '\n';
}

const withModule = (c: Config, at: number, change: Partial<StatuslineModule>): Config => ({
  ...c,
  modules: c.modules.map((m, i) => (i === at ? { ...m, ...change } : m)),
});

export const toggle = (c: Config, at: number): Config =>
  withModule(c, at, { enabled: !c.modules[at]!.enabled });

export function moveModule(c: Config, from: number, to: number): Config {
  const modules = [...c.modules];
  modules.splice(to, 0, ...modules.splice(from, 1));
  return { ...c, modules };
}

export function setAlias(c: Config, at: number, accountId: string, text: string): Config {
  const m = c.modules[at]!;
  const rest = { ...m.aliases };
  delete rest[accountId];
  const alias = aliasOf(text);
  if (!alias) return withModule(c, at, { aliases: rest });
  const first = !m.aliases[accountId];
  return withModule(c, at, {
    aliases: { ...rest, [accountId]: alias },
    ...(first && { enabled: true, mode: m.mode === 'user' ? 'alias' : m.mode }),
  });
}

export function stepField(c: Config, at: number, field: Field, step: 1 | -1): Config {
  if (field === 'alias') return c;
  if (field === 'icon') return withModule(c, at, { icon: !c.modules[at]!.icon });
  const m = c.modules[at]!;
  const values = valuesOf(defOf(m.id), field);
  const next = values[(values.indexOf(m[field]) + step + values.length) % values.length]!;
  return withModule(c, at, { [field]: next } as Partial<StatuslineModule>);
}

export function cycleStyle(c: Config): Config {
  const style = STYLES[(STYLES.indexOf(c.style) + 1) % STYLES.length]!;
  return { ...c, style, modules: c.modules.map((m) => ({ ...m, style })) };
}

export const cycleSeparator = (c: Config): Config => ({
  ...c,
  separator: SEPARATORS[(SEPARATORS.indexOf(c.separator) + 1) % SEPARATORS.length]!,
});

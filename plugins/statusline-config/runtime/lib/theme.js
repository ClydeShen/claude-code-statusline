'use strict';

const COLORS = {
  'fg.model': '38;5;111',
  'fg.dir': '38;5;214',
  'fg.branch': '38;5;114',
  'fg.muted': '2',
  'fg.unknown': '38;5;244',
  'sev.ok': '38;5;71',
  'sev.notice': '38;5;178',
  'sev.warn': '38;5;208',
  'sev.critical': '1;38;5;196',
};

const SLOT_COLORS = {
  muted: 'fg.muted',
  ok: 'sev.ok',
  notice: 'sev.notice',
  warn: 'sev.warn',
  error: 'sev.critical',
};

const STYLES = ['symbol', 'emoji', 'text'];

const GLYPHS = {
  sep: { emoji: ' | ', symbol: ' ¦ ', text: ' | ' },
  dir: { emoji: '📁 ', symbol: '▸ ', text: '' },
  branch: { emoji: '🌿 ', symbol: '◦ ', text: '' },
  'bracket.open': { emoji: '[', symbol: '[', text: '[' },
  'bracket.close': { emoji: ']', symbol: ']', text: ']' },
  'ctx.level': { emoji: ['🟢', '🟡', '🟠', '💀'], symbol: [], text: [] },
  'ctx.unknown': { emoji: '⚪ ', symbol: '', text: '' },
  'ctx.label': { emoji: '', symbol: 'ctx ', text: 'ctx ' },
  cache: { emoji: '♻️ ', symbol: '◊ ', text: 'cache ' },
  session: { emoji: 'Σ', symbol: 'Σ', text: 's' },
  quota: { emoji: '⚡', symbol: '▴ ', text: '5h ' },
  reset: { emoji: '⏳', symbol: '▾', text: '~' },
  week: { emoji: '7d ', symbol: '7d ', text: '7d ' },
  account: { emoji: '👤 ', symbol: '▫ ', text: '' },
  ellipsis: { emoji: '…', symbol: '...', text: '...' },
  left: { emoji: ' left', symbol: ' left', text: ' left' },
  unknown: { emoji: '--', symbol: '--', text: '--' },
  warn: { emoji: '!', symbol: '!', text: '!' },
  critical: { emoji: '💀', symbol: '!!', text: '!!' },
};

const SEPARATORS = {
  auto: GLYPHS.sep,
  space: { emoji: '   ', symbol: '   ', text: '   ' },
  dot: { emoji: ' • ', symbol: ' • ', text: ' - ' },
};

const LEVELS = ['ok', 'notice', 'warn', 'critical'];

const THRESHOLDS = {
  context: { notice: 50, warn: 65, critical: 80 },
  quota: { notice: 50, warn: 75, critical: 90 },
  cacheHit: { ok: 80, notice: 50 },
};

function levelOfUsed(used, thresholds) {
  if (used < thresholds.notice) return 'ok';
  if (used < thresholds.warn) return 'notice';
  if (used < thresholds.critical) return 'warn';
  return 'critical';
}

function levelOfHitRate(pct) {
  if (pct >= THRESHOLDS.cacheHit.ok) return 'ok';
  if (pct >= THRESHOLDS.cacheHit.notice) return 'notice';
  return 'warn';
}

const G = (token, style) => GLYPHS[token][style];

function makePaint(env) {
  const plain = (env.NO_COLOR || '') !== '';
  return (token, text) => (plain || !text ? text : `\x1b[${COLORS[token]}m${text}\x1b[0m`);
}

function severityText(paint, text, level, style, { skipCritical = false, suffix = '' } = {}) {
  let marker = '';
  if (level === 'warn') marker = G('warn', style);
  else if (level === 'critical' && !skipCritical) marker = G('critical', style);
  return paint(`sev.${level}`, `${text}${marker}${suffix}`);
}

const unknownText = (paint, style) => paint('fg.unknown', G('unknown', style));

function applyStyle(config, style) {
  if (!STYLES.includes(style)) return config;
  return {
    ...config,
    style,
    modules: config.modules.map((m) => (m.style === undefined ? m : { ...m, style })),
  };
}

module.exports = {
  COLORS,
  SLOT_COLORS,
  STYLES,
  GLYPHS,
  SEPARATORS,
  LEVELS,
  THRESHOLDS,
  levelOfUsed,
  levelOfHitRate,
  G,
  makePaint,
  severityText,
  unknownText,
  applyStyle,
};

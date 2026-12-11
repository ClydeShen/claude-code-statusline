'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { STYLES, SEPARATORS } = require('./theme.js');
const { META_BY_ID } = require('./catalog.js');
const { stripBom } = require('./text.js');

const DEFAULT_CONFIG = {
  version: 2,
  style: 'symbol',
  separator: 'auto',
  links: true,
  modules: [
    { id: 'model', enabled: true, mode: 'full' },
    { id: 'dir', enabled: true, style: 'symbol' },
    { id: 'branch', enabled: true, style: 'symbol' },
    { id: 'context', enabled: true, mode: 'bar', style: 'symbol', basis: 'used', bar: 'block' },
    { id: 'cache', enabled: true, mode: 'both', style: 'symbol' },
    { id: 'quota', enabled: true, mode: '5h+reset', style: 'symbol', basis: 'used', bar: 'block' },
    {
      id: 'account',
      enabled: false,
      mode: 'user',
      style: 'symbol',
      extra: 'off',
      icon: false,
      aliases: {},
    },
    { id: 'slot', enabled: false },
  ],
};

const ALIAS_MAX = 32;
const CONTROL = /\p{Cc}/gu;

const clone = (o) => structuredClone(o);

function configPath(env = process.env) {
  return path.join(
    env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'),
    'statusline-config.json',
  );
}

function envFalsy(v) {
  v = (v || '').toLowerCase();
  return v === '0' || v === 'false' || v === 'off' || v === 'no';
}
function envTruthy(v) {
  v = (v || '').toLowerCase();
  return v === '1' || v === 'true' || v === 'on' || v === 'yes';
}

function legacyDefaults(env = process.env) {
  const cfg = clone(DEFAULT_CONFIG);
  for (const m of cfg.modules) {
    if (m.id === 'model' && envFalsy(env.CLAUDE_STATUSLINE_MODEL)) m.enabled = false;
    if (m.id === 'context' && envFalsy(env.CLAUDE_STATUSLINE_ASCII_BAR)) m.mode = 'percent';
    if (m.id === 'account' && envTruthy(env.CLAUDE_STATUSLINE_ACCOUNT)) m.enabled = true;
  }
  return cfg;
}

function cleanAliases(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out = {};
  for (const [id, value] of Object.entries(raw)) {
    if (typeof value !== 'string') continue;
    const alias = Array.from(value.replace(CONTROL, '').trim()).slice(0, ALIAS_MAX).join('').trim();
    if (alias) out[id] = alias;
  }
  return out;
}

function migrateEntry(e) {
  const id = e.id === 'remaining' ? 'quota' : e.id;
  if (e.preset === undefined || e.mode !== undefined || e.style !== undefined) {
    return { ...e, id };
  }
  const p = e.preset;
  const out = { id, enabled: e.enabled };
  if (id === 'model') out.mode = p;
  else if (id === 'dir' || id === 'branch' || id === 'account') out.style = p;
  else if (id === 'context') {
    if (p === 'bar') Object.assign(out, { mode: 'bar', style: 'symbol' });
    else if (p === 'emoji') Object.assign(out, { mode: 'percent', style: 'emoji' });
    else if (p === 'text') Object.assign(out, { mode: 'percent', style: 'text' });
  } else if (id === 'cache') {
    const m = /^(both|turn|session)(-text)?$/.exec(String(p));
    if (m) Object.assign(out, { mode: m[1], style: m[2] ? 'text' : 'emoji' });
  } else if (id === 'quota') {
    Object.assign(out, { mode: '5h+reset', style: p });
  }
  return out;
}

function normalizeConfig(raw, env = process.env) {
  raw = raw && typeof raw === 'object' ? raw : {};
  const style = STYLES.includes(raw.style) ? raw.style : STYLES[0];
  const separator = Object.keys(SEPARATORS).includes(raw.separator) ? raw.separator : 'auto';
  const links = raw.links === undefined ? true : !!raw.links;
  const list = Array.isArray(raw.modules)
    ? raw.modules
    : legacyDefaults(env).modules.map((m) => {
        const rest = { ...m };
        delete rest.style;
        return rest;
      });
  const seen = new Set();
  const modules = [];

  const build = (id, src, enabled) => {
    const meta = META_BY_ID[id];
    const m = { id, enabled };
    if (meta.modes.length > 1) m.mode = meta.modes.includes(src.mode) ? src.mode : meta.modes[0];
    if (meta.styles.length) m.style = meta.styles.includes(src.style) ? src.style : style;
    if (meta.bases.length) m.basis = meta.bases.includes(src.basis) ? src.basis : meta.bases[0];
    if (meta.bars.length) m.bar = meta.bars.includes(src.bar) ? src.bar : meta.bars[0];
    if (meta.extras.length) m.extra = meta.extras.includes(src.extra) ? src.extra : meta.extras[0];
    if (meta.icon) m.icon = src.icon === true;
    if (meta.aliases) m.aliases = cleanAliases(src.aliases);
    return m;
  };

  for (const entry of list) {
    if (!entry || typeof entry !== 'object') continue;
    const e = migrateEntry(entry);
    if (!META_BY_ID[e.id] || seen.has(e.id)) continue;
    seen.add(e.id);
    modules.push(build(e.id, e, e.enabled === undefined ? true : !!e.enabled));
  }
  for (const d of DEFAULT_CONFIG.modules) {
    if (!seen.has(d.id)) modules.push(build(d.id, {}, false));
  }
  return { version: 2, style, separator, links, modules };
}

function readConfigFile(env) {
  try {
    return JSON.parse(stripBom(fs.readFileSync(configPath(env), 'utf8')));
  } catch {
    return null;
  }
}

function loadConfig(env = process.env) {
  const raw = readConfigFile(env);
  return raw && typeof raw === 'object' ? normalizeConfig(raw, env) : legacyDefaults(env);
}

module.exports = { DEFAULT_CONFIG, configPath, legacyDefaults, normalizeConfig, loadConfig };

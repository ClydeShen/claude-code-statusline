'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const {
  render,
  loadConfig,
  normalizeConfig,
  DEFAULT_CONFIG,
  applyStyle,
} = require('../../plugins/statusline-config/runtime/statusline.js');

const ROOT = path.join(__dirname, '../..');

const strip = (s) => s.replace(/\x1b\][^\x1b]*\x1b\\/g, '').replace(/\x1b\[[0-9;]*m/g, '');
const fixture = require('../fixtures/status.json');
const sample = (extra = {}) => ({ ...fixture, workspace: { current_dir: ROOT }, ...extra });
function withEnv(env, fn) {
  const saved = {};
  for (const k of Object.keys(env)) {
    saved[k] = process.env[k];
    if (env[k] === undefined) delete process.env[k];
    else process.env[k] = env[k];
  }
  try {
    return fn();
  } finally {
    for (const k of Object.keys(saved)) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  }
}
const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));

test('DEFAULT_CONFIG matches §6 and is stable under normalization', () => {
  assert.deepStrictEqual(normalizeConfig(DEFAULT_CONFIG), DEFAULT_CONFIG);
  assert.deepStrictEqual(
    DEFAULT_CONFIG.modules.map((m) => m.id),
    ['model', 'dir', 'branch', 'context', 'cache', 'quota', 'account', 'slot'],
  );
});

test('normalization: unknown ids dropped, duplicates first-wins, missing appended disabled, bad values defaulted', () => {
  const cfg = normalizeConfig({
    version: 2,
    style: 'bogus',
    links: false,
    modules: [
      { id: 'quota', mode: 'nope', style: 'nope' },
      { id: 'nope' },
      { id: 'quota', enabled: false, mode: '5h' },
      { id: 'cache', enabled: false, mode: 'turn', style: 'text' },
    ],
  });
  assert.strictEqual(cfg.style, 'symbol');
  assert.strictEqual(cfg.links, false);
  assert.deepStrictEqual(cfg.modules[0], {
    id: 'quota',
    enabled: true,
    mode: '5h+reset',
    style: 'symbol',
    basis: 'used',
    bar: 'block',
  });
  assert.deepStrictEqual(cfg.modules[1], {
    id: 'cache',
    enabled: false,
    mode: 'turn',
    style: 'text',
  });
  assert.deepStrictEqual(
    cfg.modules.slice(2).map((m) => m.id),
    ['model', 'dir', 'branch', 'context', 'account', 'slot'],
  );
  assert.ok(cfg.modules.slice(2).every((m) => m.enabled === false));
  assert.strictEqual(cfg.modules.filter((m) => m.id === 'quota').length, 1);
});

test('v1 migration table', () => {
  const v1 = (id, preset, enabled = true) => ({ id, enabled, preset });
  const mig = (...mods) => normalizeConfig({ version: 1, modules: mods }).modules;
  const get = (ms, id) => ms.find((m) => m.id === id);
  const ms = mig(
    v1('model', 'name'),
    v1('dir', 'text'),
    v1('branch', 'emoji'),
    v1('context', 'emoji'),
    v1('cache', 'turn-text'),
    v1('remaining', 'emoji', false),
    v1('account', 'symbol'),
  );
  assert.deepStrictEqual(
    ms.map((m) => m.id),
    ['model', 'dir', 'branch', 'context', 'cache', 'quota', 'account', 'slot'],
  );
  assert.strictEqual(get(ms, 'model').mode, 'name');
  assert.strictEqual(get(ms, 'dir').style, 'text');
  assert.strictEqual(get(ms, 'branch').style, 'emoji');
  assert.deepStrictEqual(get(ms, 'context'), {
    id: 'context',
    enabled: true,
    mode: 'percent',
    style: 'emoji',
    basis: 'used',
    bar: 'block',
  });
  assert.deepStrictEqual(get(ms, 'cache'), {
    id: 'cache',
    enabled: true,
    mode: 'turn',
    style: 'text',
  });
  assert.deepStrictEqual(get(ms, 'quota'), {
    id: 'quota',
    enabled: false,
    mode: '5h+reset',
    style: 'emoji',
    basis: 'used',
    bar: 'block',
  });
  const pairs = [
    [['context', 'bar'], { mode: 'bar', style: 'symbol' }],
    [['context', 'text'], { mode: 'percent', style: 'text' }],
    [['cache', 'both'], { mode: 'both', style: 'emoji' }],
    [['cache', 'session-text'], { mode: 'session', style: 'text' }],
    [['remaining', 'text'], { mode: '5h+reset', style: 'text' }],
    [['remaining', 'symbol'], { mode: '5h+reset', style: 'symbol' }],
  ];
  for (const [[id, p], want] of pairs) {
    const m = get(mig(v1(id, p)), id === 'remaining' ? 'quota' : id);
    assert.strictEqual(m.mode, want.mode, `${id}/${p}`);
    assert.strictEqual(m.style, want.style, `${id}/${p}`);
  }
});

test('legacy env mapping when no config file; config file wins; bad file falls back', () => {
  const dir = tmp('sl-cfg-');
  const env = {
    CLAUDE_CONFIG_DIR: dir,
    CLAUDE_STATUSLINE_MODEL: '0',
    CLAUDE_STATUSLINE_ASCII_BAR: 'false',
    CLAUDE_STATUSLINE_ACCOUNT: 'on',
  };
  const get = (cfg, id) => cfg.modules.find((m) => m.id === id);
  const cfg = withEnv(env, () => loadConfig());
  assert.strictEqual(get(cfg, 'model').enabled, false);
  assert.strictEqual(get(cfg, 'context').mode, 'percent');
  assert.strictEqual(get(cfg, 'account').enabled, true);
  const plain = withEnv(
    {
      ...env,
      CLAUDE_STATUSLINE_MODEL: undefined,
      CLAUDE_STATUSLINE_ASCII_BAR: undefined,
      CLAUDE_STATUSLINE_ACCOUNT: undefined,
    },
    () => loadConfig(),
  );
  assert.deepStrictEqual(plain, DEFAULT_CONFIG);

  const file = path.join(dir, 'statusline-config.json');
  fs.writeFileSync(file, JSON.stringify({ version: 2, modules: [{ id: 'model', mode: 'name' }] }));
  const wins = withEnv(env, () => loadConfig());
  assert.strictEqual(wins.modules[0].id, 'model');
  assert.strictEqual(wins.modules[0].enabled, true);
  assert.strictEqual(wins.modules[0].mode, 'name');
  fs.writeFileSync(file, '{not json');
  assert.strictEqual(
    get(
      withEnv(env, () => loadConfig()),
      'model',
    ).enabled,
    false,
  );
});

test('normalization of basis and bar', () => {
  const cfg = normalizeConfig({
    modules: [
      { id: 'context', basis: 'left', bar: 'dot' },
      { id: 'quota', basis: 'nope', bar: 'nope' },
      { id: 'cache', basis: 'left', bar: 'dot' },
      { id: 'dir', basis: 'left' },
    ],
  });
  const get = (id) => cfg.modules.find((m) => m.id === id);
  assert.strictEqual(get('context').basis, 'left');
  assert.strictEqual(get('context').bar, 'dot');
  assert.strictEqual(get('quota').basis, 'used');
  assert.strictEqual(get('quota').bar, 'block');
  for (const id of ['cache', 'dir', 'model', 'branch', 'account']) {
    assert.ok(!('basis' in get(id)) && !('bar' in get(id)), id);
  }
  const t = applyStyle(
    normalizeConfig({ modules: [{ id: 'quota', basis: 'left', bar: 'parallelogram' }] }),
    'text',
  );
  assert.strictEqual(t.modules.find((m) => m.id === 'quota').basis, 'left');
  assert.strictEqual(t.modules.find((m) => m.id === 'quota').bar, 'parallelogram');
});

test('bar "line" (removed) normalizes to block', () => {
  const cfg = normalizeConfig({
    modules: [
      { id: 'context', bar: 'line' },
      { id: 'quota', bar: 'line' },
    ],
  });
  assert.strictEqual(cfg.modules[0].bar, 'block');
  assert.strictEqual(cfg.modules[1].bar, 'block');
});

test('config without a modules array (or not an object) yields the defaults, not a blank line', () => {
  const dir = tmp('sl-cfg-');
  withEnv(
    {
      CLAUDE_CONFIG_DIR: dir,
      CLAUDE_STATUSLINE_MODEL: undefined,
      CLAUDE_STATUSLINE_ASCII_BAR: undefined,
      CLAUDE_STATUSLINE_ACCOUNT: undefined,
    },
    () => {
      for (const raw of [{}, { version: 2 }, { modules: 'x' }, null, 'str', 42, []]) {
        assert.deepStrictEqual(normalizeConfig(raw), DEFAULT_CONFIG, JSON.stringify(raw));
      }
      fs.writeFileSync(path.join(dir, 'statusline-config.json'), '{}');
      assert.deepStrictEqual(loadConfig(), DEFAULT_CONFIG);
      assert.ok(strip(render(sample(), null)).length > 0);
    },
  );
  withEnv({ CLAUDE_STATUSLINE_MODEL: '0' }, () => {
    assert.strictEqual(normalizeConfig({}).modules.find((m) => m.id === 'model').enabled, false);
  });
  assert.ok(normalizeConfig({ modules: [] }).modules.every((m) => m.enabled === false));
});

test('default modules inherit a top-level style when `modules` is absent', () => {
  const cfg = normalizeConfig({ style: 'emoji', separator: 'space' });
  assert.strictEqual(cfg.style, 'emoji');
  assert.strictEqual(cfg.separator, 'space');
  for (const m of cfg.modules) {
    if (m.id !== 'model' && m.id !== 'slot') assert.strictEqual(m.style, 'emoji', m.id);
  }
  withEnv(
    {
      CLAUDE_STATUSLINE_MODEL: undefined,
      CLAUDE_STATUSLINE_ASCII_BAR: undefined,
      CLAUDE_STATUSLINE_ACCOUNT: undefined,
    },
    () => assert.deepStrictEqual(normalizeConfig({ style: 'bogus' }), DEFAULT_CONFIG),
  );
});

test('account fields: mode, extra and icon fall back; aliases keep trimmed non-empty strings', () => {
  const acct = (over) =>
    normalizeConfig({ modules: [{ id: 'account', ...over }] }).modules.find(
      (m) => m.id === 'account',
    );
  const fallback = acct({ mode: 'name', extra: 'x', icon: 'yes', aliases: [] });
  assert.strictEqual(fallback.mode, 'user');
  assert.strictEqual(fallback.extra, 'off');
  assert.strictEqual(fallback.icon, false);
  assert.deepStrictEqual(fallback.aliases, {});
  const set = acct({ mode: 'alias', extra: 'org', icon: true });
  assert.deepStrictEqual([set.mode, set.extra, set.icon], ['alias', 'org', true]);

  const long = 'x'.repeat(40);
  const aliases = acct({
    aliases: {
      a: '  work  ',
      b: '',
      c: '   ',
      d: 7,
      e: null,
      f: long,
      g: 'li\u0007ne\u001b[31m',
    },
  }).aliases;
  assert.deepStrictEqual(aliases, { a: 'work', f: 'x'.repeat(32), g: 'line[31m' });
  assert.deepStrictEqual(acct({ aliases: 'x' }).aliases, {});
  assert.deepStrictEqual(acct({ aliases: null }).aliases, {});
});

test('a v1 account preset still maps to a style and gets the new defaults', () => {
  const cfg = normalizeConfig({ modules: [{ id: 'account', preset: 'text', enabled: true }] });
  const m = cfg.modules.find((x) => x.id === 'account');
  assert.strictEqual(m.style, 'text');
  assert.strictEqual(m.mode, 'user');
  assert.strictEqual(m.extra, 'off');
});

test('only the account module carries extra, icon and aliases', () => {
  for (const m of normalizeConfig({}).modules) {
    const has = ['extra', 'icon', 'aliases'].map((k) => k in m);
    assert.deepStrictEqual(has, m.id === 'account' ? [true, true, true] : [false, false, false]);
  }
});

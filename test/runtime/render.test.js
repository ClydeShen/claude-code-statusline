'use strict';
const test = require('node:test');
const assert = require('node:assert');
const cp = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const {
  render,
  normalizeConfig,
  DEFAULT_CONFIG,
  MODULE_META,
  applyStyle,
  SEPARATORS,
} = require('../../plugins/statusline-config/runtime/statusline.js');

const ROOT = path.join(__dirname, '../..');

const NOW = 1_800_000_000_000;
const strip = (s) => s.replace(/\x1b\][^\x1b]*\x1b\\/g, '').replace(/\x1b\[[0-9;]*m/g, '');
const fixture = require('../fixtures/status.json');
const sample = (extra = {}) => ({ ...fixture, workspace: { current_dir: ROOT }, ...extra });
const only = (ids, over = {}) => {
  const cfg = normalizeConfig(DEFAULT_CONFIG);
  cfg.modules = cfg.modules.map((m) => ({
    ...m,
    enabled: ids.includes(m.id),
    ...(over[m.id] || {}),
  }));
  return cfg;
};
const R = (data, cfg, opts = {}) => render(data, cfg, { now: NOW, env: {}, ...opts });
const one = (id, mode, style, data = sample(), opts) =>
  R(data, only([id], { [id]: { ...(mode ? { mode } : {}), ...(style ? { style } : {}) } }), opts);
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
const emptySwap = () => tmp('sl-noswap-');

test('every module x mode x style renders a string without throwing (with and without data)', () => {
  const swap = tmp('sl-swap-');
  fs.writeFileSync(
    path.join(swap, 'sequence.json'),
    JSON.stringify({ activeAccountNumber: '1', accounts: { 1: { email: 'bob@x.io' } } }),
  );
  withEnv({ CLAUDE_SWAP_DIR: swap }, () => {
    for (const meta of MODULE_META) {
      for (const mode of meta.modes) {
        for (const style of meta.styles.length ? meta.styles : [undefined]) {
          for (const data of [sample(), { model: {}, cwd: os.tmpdir() }]) {
            const out = one(meta.id, mode, style, data);
            assert.strictEqual(typeof out, 'string', `${meta.id}/${mode}/${style}`);
          }
        }
      }
    }
  });
});

test('§4.1 examples (symbol / emoji / text)', () => {
  const s = (id, mode, style, data) => strip(one(id, mode, style, data));
  assert.strictEqual(s('model', 'full'), '[Opus - high]');
  assert.strictEqual(s('model', 'name'), '[Opus]');
  assert.strictEqual(
    s('context', 'percent', 'symbol', sample({ context_window: { remaining_percentage: 62 } })),
    'ctx 46%',
  );
  const ctx = sample({ context_window: { remaining_percentage: 62 } });
  assert.strictEqual(s('context', 'bar', 'symbol', ctx), '[████░░░░░░] 46%');
  assert.strictEqual(s('context', 'bar', 'text', ctx), '[####......] 46%');
  assert.strictEqual(s('context', 'percent', 'emoji', ctx), '🟢 46%');
  assert.strictEqual(s('cache', 'both', 'symbol'), '◊ 80% Σ95%');
  assert.strictEqual(s('cache', 'both', 'emoji'), '♻️ 80% Σ95%');
  assert.strictEqual(s('cache', 'both', 'text'), 'cache 80% s95%');
  assert.strictEqual(s('cache', 'turn', 'symbol'), '◊ 80%');
  assert.strictEqual(s('cache', 'session', 'text'), 'cache s95%');
  assert.strictEqual(s('quota', '5h+reset', 'symbol'), '▴ 38% ▾1h12m');
  assert.strictEqual(s('quota', '5h+reset', 'emoji'), '⚡38% ⏳1h12m');
  assert.strictEqual(s('quota', '5h+reset', 'text'), '5h 38% ~1h12m');
  assert.strictEqual(s('quota', '5h', 'symbol'), '▴ 38%');
  assert.strictEqual(s('quota', '5h+7d', 'symbol'), '▴ 38% 7d 12%');
  assert.strictEqual(s('quota', '5h+7d', 'text'), '5h 38% 7d 12%');
});

test('separator follows the global style; empty modules leave none', () => {
  const none = emptySwap();
  const cfg = only(['model', 'account', 'quota']);
  const sym = withEnv({ CLAUDE_SWAP_DIR: none }, () => strip(R(sample(), cfg)));
  assert.strictEqual(sym, '[Opus - high] ¦ ▴ 38% ▾1h12m');
  const txt = withEnv({ CLAUDE_SWAP_DIR: none }, () => strip(R(sample(), applyStyle(cfg, 'text'))));
  assert.strictEqual(txt, '[Opus - high] | 5h 38% ~1h12m');
  const sep = R(sample(), only(['model', 'quota']));
  assert.ok(sep.includes('\x1b[2m ¦ \x1b[0m'));
});

test('order and enable flags are honoured', () => {
  const cfg = {
    modules: [
      { id: 'quota', mode: '5h' },
      { id: 'model', mode: 'name' },
      { id: 'dir', enabled: false },
    ],
  };
  assert.strictEqual(strip(R(sample(), cfg)), '▴ 38% ¦ [Opus]');
});

test('git / account are not consulted when their modules are off', () => {
  const real = cp.execFileSync;
  let calls = 0;
  cp.execFileSync = () => {
    calls++;
    return Buffer.from('');
  };
  try {
    R(sample(), only(['model', 'context', 'cache', 'quota']));
  } finally {
    cp.execFileSync = real;
  }
  assert.strictEqual(calls, 0);
});

test('CLI: end to end through stdin with a config file', () => {
  const dir = tmp('sl-cli-');
  fs.writeFileSync(
    path.join(dir, 'statusline-config.json'),
    JSON.stringify({
      version: 2,
      style: 'text',
      modules: [
        { id: 'model', mode: 'name' },
        { id: 'quota', style: 'text', mode: '5h' },
      ],
    }),
  );
  const out = cp
    .execFileSync('node', [path.join(ROOT, 'plugins/statusline-config/runtime/statusline.js')], {
      input: JSON.stringify(sample()),
      env: { ...process.env, CLAUDE_CONFIG_DIR: dir, NO_COLOR: '1' },
    })
    .toString();
  assert.strictEqual(out, '[Opus] | 5h 38%');
});

test('separator variants and normalization', () => {
  assert.deepStrictEqual(Object.keys(SEPARATORS), ['auto', 'space', 'dot']);
  assert.strictEqual(normalizeConfig({}).separator, 'auto');
  assert.strictEqual(normalizeConfig({ separator: 'nope' }).separator, 'auto');
  assert.strictEqual(normalizeConfig({ separator: 'dot' }).separator, 'dot');
  const line = (separator, style) =>
    strip(R(sample(), { ...applyStyle(only(['model', 'quota']), style), separator }));
  assert.strictEqual(line('auto', 'symbol'), '[Opus - high] ¦ ▴ 38% ▾1h12m');
  assert.strictEqual(line('space', 'symbol'), '[Opus - high]   ▴ 38% ▾1h12m');
  assert.strictEqual(line('dot', 'symbol'), '[Opus - high] • ▴ 38% ▾1h12m');
  assert.strictEqual(line('dot', 'emoji'), '[Opus - high] • ⚡38% ⏳1h12m');
  assert.strictEqual(line('auto', 'text'), '[Opus - high] | 5h 38% ~1h12m');
  assert.strictEqual(line('space', 'text'), '[Opus - high]   5h 38% ~1h12m');
  const dotText = line('dot', 'text');
  assert.strictEqual(dotText, '[Opus - high] - 5h 38% ~1h12m');
  assert.ok(/^[\x20-\x7e]*$/.test(dotText));
  assert.deepStrictEqual(DEFAULT_CONFIG.separator, 'auto');
  assert.strictEqual(applyStyle({ ...DEFAULT_CONFIG, separator: 'dot' }, 'text').separator, 'dot');
});

test('a module that throws is omitted; the other modules and separators are unaffected', () => {
  const { MODULES } = require('../../plugins/statusline-config/runtime/lib/render.js');
  const original = MODULES.quota;
  MODULES.quota = () => {
    throw new Error('boom');
  };
  try {
    assert.strictEqual(
      strip(R(sample(), only(['model', 'quota', 'context']))),
      '[Opus - high] ¦ [████░░░░░░] 46%',
    );
  } finally {
    MODULES.quota = original;
  }
});

test('CLI: unusable stdin prints nothing, a BOM is ignored, and the exit code is 0', () => {
  const entry = path.join(ROOT, 'plugins', 'statusline-config', 'runtime', 'statusline.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sl-stdin-'));
  const run = (input) =>
    cp.spawnSync(process.execPath, [entry], {
      input,
      encoding: 'utf8',
      env: { ...process.env, CLAUDE_CONFIG_DIR: dir, NO_COLOR: '1' },
    });
  for (const input of ['', 'not json', 'null', '42', '"text"']) {
    const r = run(input);
    assert.strictEqual(r.status, 0, JSON.stringify(input));
    assert.strictEqual(r.stdout, '', JSON.stringify(input));
  }
  const withBom = run('﻿{"model":{"display_name":"Opus"}}');
  assert.strictEqual(withBom.status, 0);
  assert.ok(withBom.stdout.startsWith('[Opus]'));
});

'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const {
  applyStyle,
  render,
  normalizeConfig,
  DEFAULT_CONFIG,
  COLORS,
  GLYPHS,
} = require('../../plugins/statusline-config/runtime/statusline.js');

const ROOT = path.join(__dirname, '../..');

const NOW = 1_800_000_000_000;
const strip = (s) => s.replace(/\x1b\][^\x1b]*\x1b\\/g, '').replace(/\x1b\[[0-9;]*m/g, '');
const fixture = require('../fixtures/status.json');
const sample = (extra = {}) => ({ ...fixture, workspace: { current_dir: ROOT }, ...extra });
const R = (data, cfg, opts = {}) => render(data, cfg, { now: NOW, env: {}, ...opts });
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

test('COLORS and GLYPHS tables match the spec', () => {
  assert.deepStrictEqual(COLORS, {
    'fg.model': '38;5;111',
    'fg.dir': '38;5;214',
    'fg.branch': '38;5;114',
    'fg.muted': '2',
    'fg.unknown': '38;5;244',
    'sev.ok': '38;5;71',
    'sev.notice': '38;5;178',
    'sev.warn': '38;5;208',
    'sev.critical': '1;38;5;196',
  });
  assert.strictEqual(GLYPHS.sep.symbol, ' ¦ ');
  assert.strictEqual(GLYPHS.cache.emoji, '♻️ ');
  assert.strictEqual(GLYPHS.ellipsis.text, '...');
  for (const [tok, g] of Object.entries(GLYPHS)) {
    assert.deepStrictEqual(Object.keys(g).sort(), ['emoji', 'symbol', 'text'], tok);
  }
});

test('text style is 7-bit ASCII; no blink anywhere', () => {
  const cfg = normalizeConfig(DEFAULT_CONFIG);
  cfg.modules.forEach((m) => {
    m.enabled = true;
    if (m.style) m.style = 'text';
  });
  cfg.style = 'text';
  const swap = tmp('sl-swap-');
  fs.writeFileSync(
    path.join(swap, 'sequence.json'),
    JSON.stringify({ activeAccountNumber: '1', accounts: { 1: { email: 'bob@x.io' } } }),
  );
  const out = withEnv({ CLAUDE_SWAP_DIR: swap }, () => strip(R(sample(), cfg)));
  assert.ok(/^[\x20-\x7e]*$/.test(out), out);
  for (const sgr of Object.values(COLORS)) {
    const params = sgr
      .replace(/38;5;\d+/, '')
      .split(';')
      .filter(Boolean);
    assert.ok(!params.includes('5') && !params.includes('6'), sgr);
  }
});

test('NO_COLOR (non-empty) removes every SGR code; empty value does not', () => {
  const cfg = normalizeConfig(DEFAULT_CONFIG);
  const plain = R(sample(), cfg, { env: { NO_COLOR: '1' } });
  assert.ok(!/\x1b\[/.test(plain));
  assert.ok(/\x1b\[/.test(R(sample(), cfg, { env: { NO_COLOR: '' } })));
  assert.strictEqual(strip(R(sample(), cfg)), plain.replace(/\x1b\][^\x1b]*\x1b\\/g, ''));
});

test('applyStyle sets every style, keeps modes, enabled flags and order', () => {
  const cfg = normalizeConfig({
    modules: [
      { id: 'cache', mode: 'turn' },
      { id: 'model', enabled: false, mode: 'name' },
      { id: 'quota', mode: '5h+7d' },
    ],
  });
  const t = applyStyle(cfg, 'text');
  const get = (c, id) => c.modules.find((m) => m.id === id);
  assert.strictEqual(t.style, 'text');
  assert.deepStrictEqual(
    t.modules.map((m) => m.id),
    cfg.modules.map((m) => m.id),
  );
  assert.strictEqual(get(t, 'cache').mode, 'turn');
  assert.strictEqual(get(t, 'cache').style, 'text');
  assert.strictEqual(get(t, 'quota').basis, 'used');
  assert.strictEqual(get(t, 'quota').mode, '5h+7d');
  assert.strictEqual(get(t, 'model').enabled, false);
  assert.strictEqual(get(t, 'model').mode, 'name');
  assert.ok(!('style' in get(t, 'model')));
  assert.strictEqual(get(cfg, 'cache').style, 'symbol');
  assert.strictEqual(applyStyle(cfg, 'bogus'), cfg);
});

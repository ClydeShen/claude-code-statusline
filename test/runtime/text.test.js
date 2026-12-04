'use strict';
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const {
  render,
  normalizeConfig,
  DEFAULT_CONFIG,
  displayWidth,
  truncate,
  formatCountdown,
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

test('countdown formats', () => {
  const t = (s) => formatCountdown(NOW / 1000 + s, NOW);
  assert.strictEqual(t(42 * 60), '42m');
  assert.strictEqual(t(30), '1m');
  assert.strictEqual(t(72 * 60), '1h12m');
  assert.strictEqual(t(3600), '1h0m');
  assert.strictEqual(t(2 * 86400 + 3 * 3600), '2d3h');
  assert.strictEqual(t(0), 'now');
  assert.strictEqual(t(-500), 'now');
  const past = sample({
    rate_limits: { five_hour: { used_percentage: 5, resets_at: NOW / 1000 - 10 } },
  });
  assert.strictEqual(strip(one('quota', '5h+reset', 'symbol', past)), '▴ 5% ▾now');
});

test('display width counts emoji as 2', () => {
  assert.strictEqual(displayWidth('abc'), 3);
  assert.strictEqual(displayWidth('📁'), 2);
  assert.strictEqual(displayWidth('♻️'), 2);
  assert.strictEqual(displayWidth('◦ ▸ ◊ ▴ ▾ Σ'), 11);
  assert.strictEqual(displayWidth(String.fromCodePoint(0x6f22, 0x5b57)), 4);
});

test('truncate keeps total within budget, ellipsis included', () => {
  assert.strictEqual(truncate('short', 10, '…'), 'short');
  assert.strictEqual(truncate('x'.repeat(40), 24, '…'), 'x'.repeat(23) + '…');
  assert.strictEqual(truncate('x'.repeat(40), 24, '...'), 'x'.repeat(21) + '...');
  const emo = truncate('🌿'.repeat(20), 10, '…');
  assert.strictEqual(emo, '🌿'.repeat(4) + '…');
  assert.ok(displayWidth(emo) <= 10);
});

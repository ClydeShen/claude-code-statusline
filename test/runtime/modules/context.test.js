'use strict';
const test = require('node:test');
const assert = require('node:assert');
const os = require('os');
const path = require('path');
const {
  render,
  normalizeConfig,
  DEFAULT_CONFIG,
} = require('../../../plugins/statusline-config/runtime/statusline.js');

const ROOT = path.join(__dirname, '../../..');

const NOW = 1_800_000_000_000;
const strip = (s) => s.replace(/\x1b\][^\x1b]*\x1b\\/g, '').replace(/\x1b\[[0-9;]*m/g, '');
const fixture = require('../../fixtures/status.json');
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
const ctxData = (remaining) =>
  sample({ context_window: { remaining_percentage: remaining, total_tokens: 1e6 } });

test('context severity: bar, percent, markers, critical has no blink', () => {
  const at = (rem, mode, style) =>
    one(
      'context',
      mode,
      style,
      sample({ context_window: { remaining_percentage: rem, total_tokens: 1e6 } }),
    );
  assert.strictEqual(strip(at(100, 'percent', 'text')), 'ctx 0%');
  assert.ok(at(40, 'percent', 'text').includes('\x1b[38;5;208mctx 72%!'));
  const crit = at(20, 'percent', 'symbol');
  assert.strictEqual(strip(crit), 'ctx 96%!!');
  assert.ok(crit.includes('\x1b[1;38;5;196m'));
  assert.ok(!/\x1b\[5/.test(crit));
  assert.strictEqual(strip(at(20, 'bar', 'emoji')), '💀 [█████████░] 96%');
  assert.strictEqual(strip(at(20, 'bar', 'symbol')), '[█████████░] 96%!!');
  assert.strictEqual(strip(at(20, 'bar', 'text')), '[#########.] 96%!!');
  assert.strictEqual(strip(at(20, 'percent', 'emoji')), '💀 96%');
  assert.strictEqual(strip(at(40, 'bar', 'emoji')), '[███████░░░] 72%!');
});

test('unknown context / no data renders gray --%', () => {
  const out = one('context', 'bar', 'symbol', { model: {}, cwd: os.tmpdir() });
  assert.strictEqual(strip(out), '[░░░░░░░░░░] --%');
  assert.ok(out.includes('\x1b[38;5;244m'));
});

test('context basis: left shows 100 - used, drains, severity from used', () => {
  const at = (rem, mode, style, bar) =>
    R(
      ctxData(rem),
      only(['context'], { context: { mode, style, basis: 'left', ...(bar ? { bar } : {}) } }),
    );
  assert.strictEqual(strip(at(62, 'percent', 'symbol')), 'ctx 54% left');
  assert.strictEqual(strip(at(62, 'percent', 'emoji')), '🟢 54% left');
  assert.strictEqual(strip(at(62, 'percent', 'text')), 'ctx 54% left');
  assert.strictEqual(strip(at(62, 'bar', 'symbol')), '[█████░░░░░] 54% left');
  assert.strictEqual(strip(at(62, 'bar', 'text')), '[#####.....] 54% left');
  const warn = at(40, 'percent', 'symbol');
  assert.strictEqual(strip(warn), 'ctx 28%! left');
  assert.ok(warn.includes('\x1b[38;5;208m'));
  const crit = at(20, 'bar', 'emoji');
  assert.strictEqual(strip(crit), '💀 [░░░░░░░░░░] 4% left');
  assert.ok(crit.includes('\x1b[1;38;5;196m'));
  assert.strictEqual(strip(at(20, 'percent', 'text')), 'ctx 4%!! left');
  assert.strictEqual(strip(one('context', 'percent', 'symbol', { model: {} })), 'ctx --%');
});

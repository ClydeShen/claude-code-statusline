'use strict';
const test = require('node:test');
const assert = require('node:assert');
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
const quotaData = (five, seven, resets = NOW / 1000 + 72 * 60) =>
  sample({
    rate_limits: {
      five_hour: { used_percentage: five, resets_at: resets },
      ...(seven == null
        ? {}
        : { seven_day: { used_percentage: seven, resets_at: NOW / 1000 + 86400 } }),
    },
  });

test('quota visibility: hidden without rate_limits, -- when window absent', () => {
  const noRl = sample();
  delete noRl.rate_limits;
  assert.strictEqual(one('quota', '5h+reset', 'symbol', noRl), '');
  assert.strictEqual(
    strip(one('quota', '5h+reset', 'symbol', sample({ rate_limits: {} }))),
    '▴ --',
  );
  const noSeven = sample({
    rate_limits: { five_hour: { used_percentage: 10, resets_at: NOW / 1000 + 60 } },
  });
  assert.strictEqual(strip(one('quota', '5h+7d', 'symbol', noSeven)), '▴ 10% 7d --');
  const a = one('quota', '5h', 'symbol', sample({ rate_limits: {} }));
  assert.ok(a.includes('\x1b[38;5;244m--'));
});

test('quota severity thresholds and markers', () => {
  const at = (p, style = 'symbol') =>
    one('quota', '5h', style, sample({ rate_limits: { five_hour: { used_percentage: p } } }));
  assert.ok(at(49).includes('\x1b[38;5;71m'));
  assert.ok(at(50).includes('\x1b[38;5;178m'));
  assert.ok(at(74).includes('\x1b[38;5;178m'));
  assert.ok(at(75).includes('\x1b[38;5;208m') && strip(at(75)).endsWith('75%!'));
  assert.ok(at(89).includes('\x1b[38;5;208m'));
  assert.ok(at(90).includes('\x1b[1;38;5;196m') && strip(at(90)).endsWith('90%!!'));
  assert.ok(strip(at(95, 'emoji')).endsWith('95%💀'));
  const seven = one(
    'quota',
    '5h+7d',
    'symbol',
    sample({
      rate_limits: {
        five_hour: { used_percentage: 10 },
        seven_day: { used_percentage: 92 },
      },
    }),
  );
  assert.strictEqual(strip(seven), '▴ 10% 7d 92%!!');
});

test('quota §4.1 rows: 5h+7d+reset, bar, left', () => {
  const s = (mode, style, extra = {}, data = quotaData(38, 12)) =>
    strip(R(data, only(['quota'], { quota: { mode, style, ...extra } })));
  assert.strictEqual(s('5h+7d+reset', 'symbol'), '▴ 38% ▾1h12m 7d 12%');
  assert.strictEqual(s('5h+7d+reset', 'emoji'), '⚡38% ⏳1h12m 7d 12%');
  assert.strictEqual(s('5h+7d+reset', 'text'), '5h 38% ~1h12m 7d 12%');
  assert.strictEqual(s('bar', 'symbol'), '▴ [███░░░░░░░] 38% ▾1h12m');
  assert.strictEqual(s('bar', 'emoji'), '⚡[███░░░░░░░] 38% ⏳1h12m');
  assert.strictEqual(s('bar', 'text'), '5h [###.......] 38% ~1h12m');
  assert.strictEqual(s('5h+reset', 'symbol', { basis: 'left' }), '▴ 62% left ▾1h12m');
  assert.strictEqual(s('5h+reset', 'emoji', { basis: 'left' }), '⚡62% left ⏳1h12m');
  assert.strictEqual(s('5h+reset', 'text', { basis: 'left' }), '5h 62% left ~1h12m');
});

test('quota basis=left: both numbers follow it, `left` once at the end; bar drains; severity from used', () => {
  const s = (mode, extra = {}, data = quotaData(38, 12)) =>
    strip(R(data, only(['quota'], { quota: { mode, style: 'symbol', basis: 'left', ...extra } })));
  assert.strictEqual(s('5h'), '▴ 62% left');
  assert.strictEqual(s('5h+7d'), '▴ 62% 7d 88% left');
  assert.strictEqual(s('5h+7d+reset'), '▴ 62% ▾1h12m 7d 88% left');
  assert.strictEqual(s('bar'), '▴ [██████░░░░] 62% left ▾1h12m');
  assert.strictEqual(s('bar', { bar: 'dot' }), '▴ [●●●●●●○○○○] 62% left ▾1h12m');
  const out = R(
    quotaData(80, 95),
    only(['quota'], { quota: { mode: '5h+7d', style: 'symbol', basis: 'left' } }),
  );
  assert.strictEqual(strip(out), '▴ 20%! 7d 5%!! left');
  assert.ok(out.includes('\x1b[38;5;208m20%!'));
  assert.ok(out.includes('\x1b[1;38;5;196m5%!!'));
  assert.strictEqual(
    strip(
      R(sample({ rate_limits: {} }), only(['quota'], { quota: { mode: '5h', basis: 'left' } })),
    ),
    '▴ --',
  );
  assert.strictEqual(
    strip(R(quotaData(10), only(['quota'], { quota: { mode: '5h+7d', basis: 'left' } }))),
    '▴ 90% 7d -- left',
  );
});

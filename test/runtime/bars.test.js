'use strict';
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const {
  render,
  normalizeConfig,
  DEFAULT_CONFIG,
  BAR_CHARSETS,
  displayWidth,
} = require('../../plugins/statusline-config/runtime/statusline.js');

const ROOT = path.join(__dirname, '../..');

const NOW = 1_800_000_000_000;
const STYLES = ['symbol', 'emoji', 'text'];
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
const ctxData = (remaining) =>
  sample({ context_window: { remaining_percentage: remaining, total_tokens: 1e6 } });
const quotaData = (five, seven, resets = NOW / 1000 + 72 * 60) =>
  sample({
    rate_limits: {
      five_hour: { used_percentage: five, resets_at: resets },
      ...(seven == null
        ? {}
        : { seven_day: { used_percentage: seven, resets_at: NOW / 1000 + 86400 } }),
    },
  });

test('BAR_CHARSETS match §3.4; every charset x style draws a 10-wide bar', () => {
  assert.deepStrictEqual(Object.keys(BAR_CHARSETS), [
    'block',
    'shade',
    'dot',
    'parallelogram',
    'braille',
    'ascii',
    'equals',
  ]);
  const pair = (n) => [BAR_CHARSETS[n].fill, BAR_CHARSETS[n].empty];
  assert.deepStrictEqual(pair('block'), ['█', '░']);
  assert.deepStrictEqual(pair('shade'), ['▓', '░']);
  assert.deepStrictEqual(pair('parallelogram'), ['▰', '▱']);
  assert.deepStrictEqual(pair('dot'), ['●', '○']);
  assert.deepStrictEqual(pair('ascii'), ['#', '.']);
  assert.deepStrictEqual(pair('equals'), ['=', ' ']);
  for (const bar of Object.keys(BAR_CHARSETS)) {
    for (const style of STYLES) {
      for (const d of [ctxData(62), { model: {} }]) {
        const cfg = only(['context'], { context: { mode: 'bar', style, bar } });
        const s = strip(R(d, cfg));
        const m = /^\[(.{10})\]/.exec(s);
        assert.ok(m, `${bar}/${style}: ${s}`);
      }
    }
  }
});

test('each charset renders its fill/empty glyphs (emoji/symbol styles)', () => {
  const draw = (bar, style = 'symbol') =>
    strip(R(ctxData(62), only(['context'], { context: { mode: 'bar', style, bar } })));
  assert.strictEqual(draw('block'), '[████░░░░░░] 46%');
  assert.strictEqual(draw('shade'), '[▓▓▓▓░░░░░░] 46%');
  assert.strictEqual(draw('parallelogram'), '[▰▰▰▰▱▱▱▱▱▱] 46%');
  assert.strictEqual(draw('braille'), '[⣿⣿⣿⣿⣀⣀⣀⣀⣀⣀] 46%'.replace('⣿⣿⣿⣿⣀', '⣿⣿⣿⣿⣦'));
  assert.strictEqual(draw('dot', 'emoji'), '[●●●●○○○○○○] 46%');
  assert.strictEqual(draw('ascii'), '[####......] 46%');
  assert.strictEqual(draw('equals'), '[====      ] 46%');
});

test('text style: symbol charsets fall back to ascii; text charsets are kept', () => {
  const draw = (bar) =>
    strip(R(ctxData(62), only(['context'], { context: { mode: 'bar', style: 'text', bar } })));
  for (const bar of ['block', 'shade', 'dot', 'parallelogram', 'braille', 'ascii'])
    assert.strictEqual(draw(bar), '[####......] 46%', bar);
  assert.strictEqual(draw('equals'), '[====      ] 46%');
  for (const bar of Object.keys(BAR_CHARSETS)) assert.ok(/^[\x20-\x7e]*$/.test(draw(bar)), bar);
  const q = strip(
    R(quotaData(38), only(['quota'], { quota: { mode: 'bar', style: 'text', bar: 'dot' } })),
  );
  assert.strictEqual(q, '5h [###.......] 38% ~1h12m');
});

test('braille bar: smooth partial cells (§3.4)', () => {
  const { barString } = {
    barString: (v) =>
      strip(
        R(
          v == null ? { model: {} } : ctxData(16.5 + ((100 - v) * 83.5) / 100),
          only(['context'], { context: { mode: 'bar', style: 'symbol', bar: 'braille' } }),
        ),
      ).replace(/\].*/, ']'),
  };
  assert.strictEqual(barString(null), '[⣀⣀⣀⣀⣀⣀⣀⣀⣀⣀]');
  const at = (used) =>
    strip(
      R(
        ctxData(16.5 + ((100 - used) * 83.5) / 100),
        only(['context'], { context: { mode: 'bar', style: 'symbol', bar: 'braille' } }),
      ),
    );
  const bar = (u) => /\[(.{10})\] (\d+)%/.exec(at(u));
  assert.strictEqual(bar(0)[1], '⣀⣀⣀⣀⣀⣀⣀⣀⣀⣀');
  assert.strictEqual(bar(36)[1], '⣿⣿⣿⣦⣀⣀⣀⣀⣀⣀');
  assert.strictEqual(bar(99)[1], '⣿⣿⣿⣿⣿⣿⣿⣿⣿⣷');
  assert.strictEqual(bar(100)[1], '⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿');
  assert.ok(Array.from(bar(50)[1]).length === 10);
  const q = (p) =>
    strip(
      R(quotaData(p), only(['quota'], { quota: { mode: 'bar', style: 'symbol', bar: 'braille' } })),
    );
  assert.ok(q(36).startsWith('▴ [⣿⣿⣿⣦⣀⣀⣀⣀⣀⣀] 36%'));
  assert.ok(q(100).startsWith('▴ [⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿] 100%'));
  assert.strictEqual(displayWidth('⣿⣦⣀'), 3);
  assert.ok(
    strip(
      R(quotaData(36), only(['quota'], { quota: { mode: 'bar', style: 'text', bar: 'braille' } })),
    ).includes('[###.......]'),
  );
});

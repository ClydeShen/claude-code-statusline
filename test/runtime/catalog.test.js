'use strict';
const test = require('node:test');
const assert = require('node:assert');

const {
  DEFAULT_CONFIG,
  MODULE_META,
  BAR_CHARSETS,
} = require('../../plugins/statusline-config/runtime/statusline.js');

const STYLES = ['symbol', 'emoji', 'text'];

test('MODULE_META matches the section 4 catalogue', () => {
  assert.deepStrictEqual(
    MODULE_META.map((m) => m.id),
    DEFAULT_CONFIG.modules.map((m) => m.id),
  );
  const q = MODULE_META.find((m) => m.id === 'quota');
  assert.strictEqual(q.label, 'Plan quota');
  assert.strictEqual(MODULE_META.find((m) => m.id === 'context').label, 'Context');
  assert.deepStrictEqual(q.modes, ['5h+reset', '5h', '5h+7d', '5h+7d+reset', 'bar']);
  assert.deepStrictEqual(q.bases, ['used', 'left']);
  assert.deepStrictEqual(q.bars, Object.keys(BAR_CHARSETS));
  assert.deepStrictEqual(q.fields, ['mode', 'style', 'basis', 'bar']);
  const fields = Object.fromEntries(MODULE_META.map((m) => [m.id, m.fields]));
  assert.deepStrictEqual(fields, {
    model: ['mode'],
    dir: ['style'],
    branch: ['style'],
    context: ['mode', 'style', 'basis', 'bar'],
    cache: ['mode', 'style'],
    quota: ['mode', 'style', 'basis', 'bar'],
    account: ['mode', 'extra', 'icon', 'style'],
    slot: [],
  });
  assert.deepStrictEqual(MODULE_META.find((m) => m.id === 'model').styles, []);
  assert.deepStrictEqual(MODULE_META.find((m) => m.id === 'cache').styles, STYLES);
});

test('the first value of every list is the default the config falls back to', () => {
  const { normalizeConfig } = require('../../plugins/statusline-config/runtime/statusline.js');
  const fallback = normalizeConfig({
    modules: MODULE_META.map((m) => ({
      id: m.id,
      mode: 'invalid',
      style: 'invalid',
      basis: 'invalid',
      bar: 'invalid',
      extra: 'invalid',
      icon: 'invalid',
    })),
  });
  for (const meta of MODULE_META) {
    const entry = fallback.modules.find((m) => m.id === meta.id);
    if (meta.modes.length > 1) assert.strictEqual(entry.mode, meta.modes[0], `${meta.id} mode`);
    if (meta.styles.length) assert.strictEqual(entry.style, meta.styles[0], `${meta.id} style`);
    if (meta.bases.length) assert.strictEqual(entry.basis, meta.bases[0], `${meta.id} basis`);
    if (meta.bars.length) assert.strictEqual(entry.bar, meta.bars[0], `${meta.id} bar`);
    if (meta.extras.length) assert.strictEqual(entry.extra, meta.extras[0], `${meta.id} extra`);
    if (meta.icon) assert.strictEqual(entry.icon, false, `${meta.id} icon`);
  }
});

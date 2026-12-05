'use strict';

const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const fs = require('node:fs');

const source = fs.readFileSync(
  path.join(__dirname, '../../plugins/statusline-config/test/parity-golden.ts'),
  'utf8',
);
const golden = JSON.parse(source.slice(source.indexOf('`') + 1, source.lastIndexOf('`')));
const { normalizeConfig, legacyDefaults } = require(
  path.join(__dirname, '../../plugins/statusline-config/runtime/lib/config.js'),
);
const { MODULE_META } = require(
  path.join(__dirname, '../../plugins/statusline-config/runtime/lib/catalog.js'),
);

const run = (text, env) => {
  const parse = () => {
    try {
      return JSON.parse((text ?? '').replace(/^\uFEFF/, ''));
    } catch {
      return null;
    }
  };
  const raw = parse();
  return raw && typeof raw === 'object' ? normalizeConfig(raw, env) : legacyDefaults(env);
};

test('runtime normalization matches the golden file the configurator mod is tested against', () => {
  for (const { text, env, expected } of golden.cases) {
    assert.deepStrictEqual(
      run(text, env),
      expected,
      `${JSON.stringify(text)} ${JSON.stringify(env)}`,
    );
  }
});

test('runtime catalog matches the golden catalog the configurator mod is tested against', () => {
  const catalog = MODULE_META.map((m) => ({
    id: m.id,
    label: m.label,
    description: m.description,
    modes: m.modes,
    hasStyle: m.styles.length > 0,
    hasBasis: m.bases.length > 0,
    extras: m.extras,
    hasIcon: m.icon,
    hasAliases: m.aliases,
  }));
  assert.deepStrictEqual(catalog, golden.catalog);
});

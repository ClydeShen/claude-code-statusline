'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const js = require('@eslint/js');
const json = require('@eslint/json').default;
const tseslint = require('typescript-eslint');

const ROOT = path.join(__dirname, '..', '..');
const INDEX = fs.readFileSync(path.join(ROOT, 'docs', 'RULES.md'), 'utf8');
const named = new Set([...INDEX.matchAll(/`([^`]+)`/g)].map((match) => match[1]));
const mentions = (token) => INDEX.includes(`\`${token}`);

const presetValues = new Map();
for (const rules of [
  js.configs.recommended.rules,
  json.configs.recommended.rules,
  ...tseslint.configs.recommended.map((config) => config.rules ?? {}),
]) {
  for (const [rule, value] of Object.entries(rules)) {
    presetValues.set(rule, [...(presetValues.get(rule) ?? []), JSON.stringify(value)]);
  }
}
const isPreset = (rule, value) => (presetValues.get(rule) ?? []).includes(JSON.stringify(value));

test('every lint rule the config sets itself is in docs/RULES.md', () => {
  const config = require(path.join(ROOT, 'eslint.config.js'));
  const own = new Set();
  for (const entry of config) {
    for (const [rule, value] of Object.entries(entry.rules ?? {})) {
      if (!isPreset(rule, value)) own.add(rule);
    }
  }
  const missing = [...own].filter((rule) => !named.has(rule) && !mentions(rule));
  assert.deepStrictEqual(missing, []);
});

test('every check script is in docs/RULES.md', () => {
  const { scripts } = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const checks = Object.keys(scripts).filter(
    (name) => name.startsWith('check:') || name === 'no-cjk',
  );
  const missing = checks
    .filter((name) => name !== 'check:static')
    .filter((name) => !INDEX.includes(`npm run ${name}`));
  assert.deepStrictEqual(missing, []);
});

test('every file docs/RULES.md names as a check exists', () => {
  const files = [...named].filter((token) => /^(test|\.github)\/.+\.js$/.test(token));
  const missing = files.filter((file) => !fs.existsSync(path.join(ROOT, file)));
  assert.ok(files.length > 0);
  assert.deepStrictEqual(missing, []);
});

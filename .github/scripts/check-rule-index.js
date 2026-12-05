#!/usr/bin/env node
'use strict';
const fs = require('fs');
const path = require('path');
const js = require('@eslint/js');
const json = require('@eslint/json').default;
const tseslint = require('typescript-eslint');

const ROOT = path.join(__dirname, '..', '..');
const INDEX_FILE = 'docs/RULES.md';
const INDEX = fs.readFileSync(path.join(ROOT, INDEX_FILE), 'utf8');
const named = new Set([...INDEX.matchAll(/`([^`]+)`/g)].map((match) => match[1]));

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

const ownRules = new Set();
for (const entry of require(path.join(ROOT, 'eslint.config.js'))) {
  for (const [rule, value] of Object.entries(entry.rules ?? {})) {
    if (!isPreset(rule, value)) ownRules.add(rule);
  }
}

const { scripts } = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const checkScripts = Object.keys(scripts).filter(
  (name) => (name.startsWith('check:') && name !== 'check:static') || name === 'no-cjk',
);
const checkFiles = [...named].filter((token) => /^(test|\.github)\/.+\.js$/.test(token));

const problems = [
  ...[...ownRules]
    .filter((rule) => !named.has(rule))
    .map((rule) => `lint rule ${rule} is not listed`),
  ...checkScripts
    .filter((name) => !INDEX.includes(`npm run ${name}`))
    .map((name) => `script npm run ${name} is not listed`),
  ...checkFiles
    .filter((file) => !fs.existsSync(path.join(ROOT, file)))
    .map((file) => `${file} is listed but does not exist`),
];

if (problems.length) {
  for (const problem of problems) console.error(`${INDEX_FILE}: ${problem}`);
  process.exit(1);
}
console.log(
  `Rule index check passed (${ownRules.size} lint rules, ${checkScripts.length} scripts, ${checkFiles.length} files).`,
);

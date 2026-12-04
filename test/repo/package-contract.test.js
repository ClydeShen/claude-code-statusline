'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '../..');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

test('the runtime is zero-dependency: package.json declares no dependencies', () => {
  for (const key of ['dependencies', 'optionalDependencies', 'peerDependencies']) {
    assert.strictEqual(pkg[key], undefined, key);
  }
});

test('there is no build step', () => {
  for (const name of ['build', 'prebuild', 'postbuild']) {
    assert.strictEqual(pkg.scripts[name], undefined, name);
  }
});

test('engines.node and .nvmrc name the same major version', () => {
  const nvmrc = fs.readFileSync(path.join(ROOT, '.nvmrc'), 'utf8').trim();
  assert.strictEqual(pkg.engines.node, `>=${nvmrc}`);
});

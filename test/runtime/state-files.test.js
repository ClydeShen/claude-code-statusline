'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const {
  stateDir,
  statePath,
  readState,
  writeState,
  prune,
  KEEP_MS,
  MAX_FILES,
} = require('../../plugins/statusline-config/runtime/lib/state-files.js');

const DAY = 86_400_000;
const NOW = Date.now();
const reset = () => fs.rmSync(stateDir(), { recursive: true, force: true });
const age = (file, ms) => fs.utimesSync(file, new Date(NOW - ms), new Date(NOW - ms));
const names = () => fs.readdirSync(stateDir()).filter((n) => !n.startsWith('.'));

test.beforeEach(reset);

test('state lives in one folder under the OS temp dir', () => {
  assert.strictEqual(stateDir(), path.join(os.tmpdir(), 'claude-statusline'));
  assert.strictEqual(statePath('ctx', 's1'), path.join(stateDir(), 'ctx-s1.json'));
});

test('a value written is read back; a missing one reads as null', () => {
  assert.strictEqual(writeState('ctx', 's1', { a: 1 }, NOW), true);
  assert.deepStrictEqual(readState('ctx', 's1'), { a: 1 });
  assert.strictEqual(readState('ctx', 'nope'), null);
});

test('a session id that is empty or could escape the folder is refused', () => {
  for (const bad of ['', null, undefined, 'a/b', 'a\\b', '..', 'x..y']) {
    assert.strictEqual(statePath('ctx', bad), null);
    assert.strictEqual(writeState('ctx', bad, {}, NOW), false);
  }
  assert.ok(!fs.existsSync(stateDir()));
});

test('prune deletes files untouched for longer than the keep window and keeps the rest', () => {
  writeState('ctx', 'old', {}, NOW);
  writeState('ctx', 'new', {}, NOW);
  age(statePath('ctx', 'old'), KEEP_MS + DAY);
  fs.rmSync(path.join(stateDir(), '.last-prune'));
  prune(NOW);
  assert.deepStrictEqual(names(), ['ctx-new.json']);
});

test('prune runs at most once a day', () => {
  writeState('ctx', 'old', {}, NOW);
  age(statePath('ctx', 'old'), KEEP_MS + DAY);
  assert.strictEqual(prune(NOW + 1), false);
  assert.deepStrictEqual(names(), ['ctx-old.json']);
  assert.strictEqual(prune(NOW + DAY + 1), true);
  assert.deepStrictEqual(names(), []);
});

test('past the file cap, the oldest files go first', () => {
  fs.mkdirSync(stateDir(), { recursive: true });
  for (let i = 0; i < MAX_FILES + 3; i++) {
    const file = statePath('ctx', `s${i}`);
    fs.writeFileSync(file, '{}');
    age(file, (MAX_FILES + 3 - i) * 1000);
  }
  prune(NOW);
  const left = names();
  assert.strictEqual(left.length, MAX_FILES);
  for (const gone of ['ctx-s0.json', 'ctx-s1.json', 'ctx-s2.json']) assert.ok(!left.includes(gone));
});

'use strict';
const test = require('node:test');
const assert = require('node:assert');
const cp = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const CLI = path.join(__dirname, '../../plugins/statusline-config/runtime/slot.js');
const project = () => fs.mkdtempSync(path.join(os.tmpdir(), 'slot-cli-'));
const fileOf = (dir) => path.join(dir, '.claude', 'statusline.json');
const read = (dir) => JSON.parse(fs.readFileSync(fileOf(dir), 'utf8'));
const run = (args, env = {}) => {
  const r = cp.spawnSync(process.execPath, [CLI, ...args], {
    encoding: 'utf8',
    env: { ...process.env, CLAUDE_PROJECT_DIR: '', ...env },
  });
  return { status: r.status, out: r.stdout, err: r.stderr };
};

test('set writes the slot file in the project and prints nothing', () => {
  const dir = project();
  const r = run(['set', 'tasks', '10/100', '--color', 'ok', '--project', dir]);
  assert.strictEqual(r.status, 0, r.err);
  assert.strictEqual(r.out, '');
  assert.deepStrictEqual(read(dir), {
    version: 1,
    slots: { tasks: { text: '10/100', color: 'ok' } },
  });
});

test('the project defaults to CLAUDE_PROJECT_DIR', () => {
  const dir = project();
  assert.strictEqual(run(['set', 'a', 'x'], { CLAUDE_PROJECT_DIR: dir }).status, 0);
  assert.deepStrictEqual(read(dir).slots, { a: { text: 'x' } });
});

test('set replaces an entry in place; a new name goes last; other keys are kept', () => {
  const dir = project();
  fs.mkdirSync(path.join(dir, '.claude'));
  fs.writeFileSync(
    fileOf(dir),
    JSON.stringify({ $schema: 's', version: 1, slots: { a: { text: '1' } } }),
  );
  run(['set', 'b', '2', '--project', dir]);
  run(['set', 'a', '3', '--link', 'https://x.io', '--project', dir]);
  const doc = read(dir);
  assert.strictEqual(doc.$schema, 's');
  assert.deepStrictEqual(Object.keys(doc.slots), ['a', 'b']);
  assert.deepStrictEqual(doc.slots.a, { text: '3', link: 'https://x.io' });
});

test('clear removes one slot, and the file once the last one is gone', () => {
  const dir = project();
  run(['set', 'a', '1', '--project', dir]);
  run(['set', 'b', '2', '--project', dir]);
  run(['clear', 'a', '--project', dir]);
  assert.deepStrictEqual(Object.keys(read(dir).slots), ['b']);
  run(['clear', '--all', '--project', dir]);
  assert.ok(!fs.existsSync(fileOf(dir)));
});

test('bad usage exits 2 and writes nothing', () => {
  const dir = project();
  for (const args of [
    ['set', 'a'],
    ['set', '1a', 'x'],
    ['set', 'a', 'x', '--color', 'pink'],
    ['set', 'a', 'x', '--link', 'ftp://x'],
    ['set', 'a', 'two', 'words'],
    ['nope'],
    ['set', 'a', 'x', '--bogus'],
  ]) {
    const r = run([...args, '--project', dir]);
    assert.strictEqual(r.status, 2, args.join(' '));
    assert.match(r.err, /--help/);
  }
  assert.ok(!fs.existsSync(fileOf(dir)));
});

test('a file that is not a slot file is left alone and exits 1', () => {
  const dir = project();
  fs.mkdirSync(path.join(dir, '.claude'));
  fs.writeFileSync(fileOf(dir), '{oops');
  const r = run(['set', 'a', 'x', '--project', dir]);
  assert.strictEqual(r.status, 1);
  assert.strictEqual(fs.readFileSync(fileOf(dir), 'utf8'), '{oops');
});

test('--help and no command print the usage', () => {
  for (const args of [['--help'], []]) {
    const r = run(args);
    assert.strictEqual(r.status, 0);
    assert.match(r.out, /Usage: node slot\.js/);
  }
});

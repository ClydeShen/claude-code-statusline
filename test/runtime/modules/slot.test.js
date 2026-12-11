'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const {
  render,
  normalizeConfig,
  DEFAULT_CONFIG,
} = require('../../../plugins/statusline-config/runtime/statusline.js');

const strip = (s) => s.replace(/\x1b\][^\x1b]*\x1b\\/g, '').replace(/\x1b\[[0-9;]*m/g, '');
const config = (over = {}) => {
  const cfg = normalizeConfig({ ...DEFAULT_CONFIG, ...over });
  cfg.modules = cfg.modules.map((m) => ({ ...m, enabled: m.id === 'slot' }));
  return cfg;
};
const project = (doc) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'slot-'));
  if (doc !== undefined) {
    fs.mkdirSync(path.join(dir, '.claude'));
    fs.writeFileSync(
      path.join(dir, '.claude', 'statusline.json'),
      typeof doc === 'string' ? doc : JSON.stringify(doc),
    );
  }
  return dir;
};
const show = (dir, opts = {}) =>
  render(
    { workspace: { current_dir: path.join(dir, 'sub'), project_dir: dir } },
    config(opts.config),
    { env: opts.env || {} },
  );

test('slot is off by default and listed last', () => {
  const slot = DEFAULT_CONFIG.modules.at(-1);
  assert.deepStrictEqual(slot, { id: 'slot', enabled: false });
});

test('entries show in file order, joined by the separator', () => {
  const dir = project({ version: 1, slots: { b: { text: '10/100' }, a: { text: 'staging' } } });
  assert.strictEqual(strip(show(dir)), '10/100 ¦ staging');
});

test('the file is read from the project root, not the current folder', () => {
  const dir = project({ version: 1, slots: { a: { text: 'root' } } });
  const out = render(
    { workspace: { current_dir: path.join(dir, 'sub'), project_dir: dir } },
    config(),
    { env: {} },
  );
  assert.strictEqual(strip(out), 'root');
});

test('no file, a broken file, or no valid entry shows nothing', () => {
  for (const doc of [
    undefined,
    '{not json',
    { version: 1 },
    { slots: [] },
    { slots: { a: { text: '' } } },
    { slots: { a: { text: 5 } } },
    { slots: { a: null } },
  ]) {
    assert.strictEqual(show(project(doc)), '', JSON.stringify(doc));
  }
});

test('an invalid entry is skipped and the others still show', () => {
  const dir = project({ slots: { a: { text: 1 }, b: { text: 'ok' } } });
  assert.strictEqual(strip(show(dir)), 'ok');
});

test('control and bidi characters cannot reach the terminal', () => {
  const dir = project({ slots: { a: { text: 'a\x1b[31mb\nc‮d' } } });
  const out = show(dir);
  assert.ok(!out.includes('\x1b'), JSON.stringify(out));
  assert.ok(!out.includes('‮'));
  assert.strictEqual(out, 'a [31mb c d');
});

test('long text is cut to the budget with an ellipsis', () => {
  const dir = project({ slots: { a: { text: 'x'.repeat(100) } } });
  const out = strip(show(dir));
  assert.strictEqual(out.length, 40);
  assert.ok(out.endsWith('...'));
});

test('a known color paints the entry; an unknown one leaves it plain', () => {
  const dir = project({
    slots: {
      a: { text: 'ok', color: 'ok' },
      b: { text: 'bad', color: 'error' },
      c: { text: 'odd', color: 'constructor' },
    },
  });
  const out = show(dir);
  assert.ok(out.includes('\x1b[38;5;71mok\x1b[0m'));
  assert.ok(out.includes('\x1b[1;38;5;196mbad\x1b[0m'));
  assert.ok(out.endsWith('odd'));
  assert.strictEqual(show(dir, { env: { NO_COLOR: '1' } }), 'ok ¦ bad ¦ odd');
});

test('an http(s) link wraps the text when links are on, and is dropped otherwise', () => {
  const dir = project({
    slots: {
      a: { text: 'ci', link: 'https://ci.example.com/1' },
      b: { text: 'js', link: 'javascript:alert(1)' },
    },
  });
  const out = show(dir);
  assert.ok(out.includes('\x1b]8;;https://ci.example.com/1\x1b\\ci\x1b]8;;\x1b\\'));
  assert.ok(!out.includes('javascript'));
  assert.ok(!show(dir, { config: { links: false } }).includes('\x1b]8'));
});

test('a file over 64 KiB is ignored', () => {
  const dir = project({ slots: { a: { text: 'big' } }, pad: 'x'.repeat(70_000) });
  assert.strictEqual(show(dir), '');
});

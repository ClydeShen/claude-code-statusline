'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const RUNTIME = path.join(__dirname, '..', '..', 'plugins', 'statusline-config', 'runtime');

function walk(dir, prefix = '') {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((e) =>
      e.isDirectory()
        ? walk(path.join(dir, e.name), `${prefix}${e.name}/`)
        : [`${prefix}${e.name}`],
    );
}

test('manifest.json lists exactly the runtime files, sorted, relative to runtime/', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(RUNTIME, 'manifest.json'), 'utf8'));
  const onDisk = walk(RUNTIME)
    .filter((f) => f !== 'manifest.json')
    .sort();
  assert.deepStrictEqual(manifest.files, onDisk);
  assert.deepStrictEqual(manifest.files, [...manifest.files].sort());
  assert.ok(manifest.files.includes('statusline.js'));
  assert.ok(manifest.files.includes('context-monitor.js'));
  assert.ok(manifest.files.includes('lib/cache-stats.js'));
});

test('every relative require in the runtime resolves to a listed file', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(RUNTIME, 'manifest.json'), 'utf8'));
  for (const file of manifest.files.filter((f) => f.endsWith('.js'))) {
    const src = fs.readFileSync(path.join(RUNTIME, file), 'utf8');
    for (const m of src.matchAll(/require\('(\.[^']+)'\)/g)) {
      const target = path.posix.normalize(path.posix.join(path.posix.dirname(file), m[1]));
      assert.ok(
        manifest.files.includes(target),
        `${file} requires ${m[1]} which is not in the manifest`,
      );
    }
  }
});

test('the minimum Node major is one integer shared by manifest, package.json engines and .nvmrc', () => {
  const root = path.join(RUNTIME, '..', '..', '..');
  const manifest = JSON.parse(fs.readFileSync(path.join(RUNTIME, 'manifest.json'), 'utf8'));
  assert.ok(
    Number.isInteger(manifest.node) && manifest.node >= 22,
    `manifest.node = ${manifest.node}`,
  );
  const engines = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).engines.node;
  assert.strictEqual(engines, `>=${manifest.node}`);
  const nvmrc = fs.readFileSync(path.join(root, '.nvmrc'), 'utf8').trim();
  assert.strictEqual(nvmrc, String(manifest.node));
});

test('docs/DESIGN.md documents every runtime file in its code layout table', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(RUNTIME, 'manifest.json'), 'utf8'));
  const design = fs.readFileSync(path.join(RUNTIME, '..', '..', '..', 'docs', 'DESIGN.md'), 'utf8');
  const rows = design.split('\n').filter((line) => line.startsWith('| `'));
  for (const file of manifest.files) {
    const documented = rows.some((row) => row.startsWith(`| \`${file}\``));
    assert.ok(documented, `${file} has no row in the DESIGN.md code layout table`);
  }
});

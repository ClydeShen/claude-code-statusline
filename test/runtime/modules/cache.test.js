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

const ROOT = path.join(__dirname, '../../..');

const NOW = 1_800_000_000_000;
const strip = (s) => s.replace(/\x1b\][^\x1b]*\x1b\\/g, '').replace(/\x1b\[[0-9;]*m/g, '');
const fixture = require('../../fixtures/status.json');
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
const one = (id, mode, style, data = sample(), opts) =>
  R(data, only([id], { [id]: { ...(mode ? { mode } : {}), ...(style ? { style } : {}) } }), opts);
const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
const usage = (read, other) =>
  sample({
    context_window: {
      current_usage: {
        input_tokens: other,
        cache_creation_input_tokens: 0,
        cache_read_input_tokens: read,
      },
    },
  });

test('cache severity colors and markers', () => {
  const warn = one('cache', 'turn', 'text', usage(42, 58));
  assert.strictEqual(strip(warn), 'cache 42%!');
  assert.ok(warn.includes('\x1b[38;5;208m42%!'));
  assert.ok(one('cache', 'turn', 'symbol', usage(60, 40)).includes('\x1b[38;5;178m60%'));
  assert.ok(one('cache', 'turn', 'symbol', usage(90, 10)).includes('\x1b[38;5;71m90%'));
  assert.strictEqual(strip(one('cache', 'turn', 'emoji', usage(42, 58))), '♻️ 42%!');
  const unk = one('cache', 'turn', 'symbol', sample({ context_window: {} }));
  assert.strictEqual(strip(unk), '◊ --');
  assert.ok(unk.includes('\x1b[38;5;244m--'));
});

test('prompt_cache preferred over transcript; null -> unknown; absent -> cache-stats fallback', () => {
  const dir = tmp('sl-tr-');
  const tr = path.join(dir, 't.jsonl');
  fs.writeFileSync(
    tr,
    JSON.stringify({
      type: 'assistant',
      message: {
        id: 'm1',
        usage: { input_tokens: 100, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
      },
    }) + '\n',
  );
  const base = { transcript_path: tr, session_id: 'sl-test-pc' };
  const ses = (d) => strip(one('cache', 'session', 'symbol', sample({ ...base, ...d })));
  assert.strictEqual(ses({ prompt_cache: { hit_ratio: 0.9 } }), '◊ Σ90%');
  assert.strictEqual(ses({ prompt_cache: { hit_ratio: null } }), '◊ Σ--');
  assert.strictEqual(ses({ prompt_cache: {} }), '◊ Σ--');
  const noPc = sample(base);
  delete noPc.prompt_cache;
  const fb = strip(one('cache', 'session', 'symbol', noPc));
  assert.notStrictEqual(fb, '◊ Σ90%');
  assert.ok(fb.startsWith('◊ Σ'));
});

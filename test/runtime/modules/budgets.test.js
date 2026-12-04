'use strict';
const test = require('node:test');
const assert = require('node:assert');
const cp = require('child_process');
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
function withEnv(env, fn) {
  const saved = {};
  for (const k of Object.keys(env)) {
    saved[k] = process.env[k];
    if (env[k] === undefined) delete process.env[k];
    else process.env[k] = env[k];
  }
  try {
    return fn();
  } finally {
    for (const k of Object.keys(saved)) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  }
}
const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));

test('dir / branch / account budgets (28 / 24 / 16) per style', () => {
  const long = 'd'.repeat(40);
  const dirOut = (style) =>
    strip(R({ cwd: path.join(os.tmpdir(), long) }, only(['dir'], { dir: { style } })));
  assert.strictEqual(dirOut('symbol'), '▸ ' + 'd'.repeat(25) + '...');
  assert.strictEqual(dirOut('text'), 'd'.repeat(25) + '...');

  const real = cp.execFileSync;
  const longBranch = 'feature/' + 'x'.repeat(32);
  cp.execFileSync = (cmd, args) =>
    args.includes('symbolic-ref') ? Buffer.from(longBranch) : Buffer.from('');
  try {
    assert.strictEqual(
      strip(one('branch', null, 'symbol')),
      '◦ ' + longBranch.slice(0, 21) + '...',
    );
    assert.strictEqual(strip(one('branch', null, 'text')), longBranch.slice(0, 21) + '...');
    assert.strictEqual(strip(one('branch', null, 'emoji')), '🌿 ' + longBranch.slice(0, 23) + '…');
  } finally {
    cp.execFileSync = real;
  }

  const swap = tmp('sl-swap-');
  fs.writeFileSync(
    path.join(swap, 'sequence.json'),
    JSON.stringify({
      activeAccountNumber: '1',
      accounts: { 1: { email: 'a'.repeat(30) + '@x.io' } },
    }),
  );
  const acct = (style) =>
    withEnv({ CLAUDE_SWAP_DIR: swap }, () => strip(one('account', null, style)));
  assert.strictEqual(acct('symbol'), '@' + 'a'.repeat(13) + '...');
  assert.strictEqual(acct('text'), 'a'.repeat(13) + '...');
});

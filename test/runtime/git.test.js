'use strict';
const test = require('node:test');
const assert = require('node:assert');
const cp = require('child_process');
const path = require('path');
const {
  render,
  normalizeConfig,
  DEFAULT_CONFIG,
} = require('../../plugins/statusline-config/runtime/statusline.js');

const ROOT = path.join(__dirname, '../..');

const NOW = 1_800_000_000_000;
const fixture = require('../fixtures/status.json');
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

test('git is invoked without a shell, hidden, with a timeout', () => {
  const real = cp.execFileSync;
  const seen = [];
  cp.execFileSync = (cmd, args, opts) => {
    seen.push({ cmd, opts });
    return Buffer.from('main');
  };
  try {
    R(sample(), only(['branch', 'dir']));
  } finally {
    cp.execFileSync = real;
  }
  assert.ok(seen.length >= 2);
  for (const { cmd, opts } of seen) {
    assert.strictEqual(cmd, 'git');
    assert.strictEqual(opts.windowsHide, true);
    assert.strictEqual(opts.timeout, 1000);
    assert.ok(!opts.shell);
  }
});

test('links:false drops the OSC 8 hyperlink', () => {
  const real = cp.execFileSync;
  cp.execFileSync = () => Buffer.from('git@github.com:u/r.git');
  try {
    const cfg = only(['dir']);
    assert.ok(R(sample(), cfg).includes('\x1b]8;;https://github.com/u/r\x1b\\'));
    assert.ok(!R(sample(), { ...cfg, links: false }).includes('\x1b]8;'));
  } finally {
    cp.execFileSync = real;
  }
});

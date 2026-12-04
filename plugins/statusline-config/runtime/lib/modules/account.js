'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { G } = require('../theme.js');
const { truncate } = require('../text.js');

const BUDGET = 16;

function readSwapState() {
  try {
    const dir = process.env.CLAUDE_SWAP_DIR || path.join(os.homedir(), '.claude-swap-backup');
    return JSON.parse(fs.readFileSync(path.join(dir, 'sequence.json'), 'utf8'));
  } catch {
    return null;
  }
}

function accountName() {
  try {
    const state = readSwapState();
    const email = state.accounts?.[state.activeAccountNumber]?.email;
    return email ? String(email).split('@')[0] : '';
  } catch {
    return '';
  }
}

module.exports = function account(data, cfg, ctx) {
  const name = accountName();
  if (!name) return null;
  return ctx.paint(
    'fg.muted',
    `${G('account', cfg.style)}${truncate(name, BUDGET, G('ellipsis', cfg.style))}`,
  );
};

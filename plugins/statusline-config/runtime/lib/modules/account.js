'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { G } = require('../theme.js');
const { displayWidth, truncate } = require('../text.js');

const BUDGET = 16;
const EMAIL_BUDGET = 32;
const EXTRA_FRAME = 3;

const text = (v) => (typeof v === 'string' ? v : '');

function parseAccount(raw) {
  try {
    const a = JSON.parse(raw).oauthAccount;
    const email = text(a.emailAddress);
    if (!email) return null;
    return {
      email,
      uuid: text(a.accountUuid),
      display: text(a.displayName),
      orgType: text(a.organizationType),
      orgName: text(a.organizationName),
    };
  } catch {
    return null;
  }
}

function lookup(file) {
  try {
    return parseAccount(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

const user = (a) => a.email.split('@')[0];

const NAMES = {
  user,
  email: (a) => a.email,
  alias: (a, aliases) => (Object.hasOwn(aliases, a.uuid) ? aliases[a.uuid] : '') || user(a),
  display: (a) => a.display || user(a),
};

function planOf(a) {
  return a.orgType
    .replace(/^claude_/, '')
    .split('_')
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

function orgOf(a) {
  return a.orgName.toLowerCase().includes(a.email.toLowerCase()) ? '' : a.orgName;
}

const EXTRAS = { off: () => '', plan: planOf, org: orgOf };

function fit(name, extra, budget, ellipsis) {
  if (!extra) return truncate(name, budget, ellipsis);
  const room = budget - displayWidth(name) - EXTRA_FRAME;
  if (room < displayWidth(extra) && room <= displayWidth(ellipsis)) {
    return truncate(name, budget, ellipsis);
  }
  return `${name} (${truncate(extra, room, ellipsis)})`;
}

module.exports = function account(data, cfg, ctx) {
  const file = path.join(ctx.env.CLAUDE_CONFIG_DIR || os.homedir(), '.claude.json');
  const a = lookup(file);
  if (!a) return null;
  const name = NAMES[cfg.mode](a, cfg.aliases);
  const budget = cfg.mode === 'email' ? EMAIL_BUDGET : BUDGET;
  const body = fit(name, EXTRAS[cfg.extra](a), budget, G('ellipsis', cfg.style));
  return ctx.paint('fg.muted', `${cfg.icon ? G('account', cfg.style) : ''}${body}`);
};

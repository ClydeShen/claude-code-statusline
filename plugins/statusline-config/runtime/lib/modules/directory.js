'use strict';

const path = require('path');
const { git } = require('../git.js');
const { G } = require('../theme.js');
const { truncate } = require('../text.js');

const BUDGET = 28;

function remoteUrl(cwd) {
  try {
    const raw = git(cwd, ['remote', 'get-url', 'origin']);
    if (!raw) return '';
    const ssh = raw.match(/^git@([^:]+):(.+?)(\.git)?$/);
    if (ssh) return `https://${ssh[1]}/${ssh[2]}`;
    return raw.replace(/\.git$/, '');
  } catch {
    return '';
  }
}

module.exports = function directory(data, cfg, ctx) {
  const name = truncate(path.basename(ctx.cwd), BUDGET, G('ellipsis', cfg.style));
  const label = `${G('dir', cfg.style)}${name}`;
  const url = ctx.links ? remoteUrl(ctx.cwd) : '';
  const linked = url ? `\x1b]8;;${url}\x1b\\${label}\x1b]8;;\x1b\\` : label;
  return ctx.paint('fg.dir', linked);
};

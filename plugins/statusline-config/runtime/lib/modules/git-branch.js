'use strict';

const { git } = require('../git.js');
const { G } = require('../theme.js');
const { truncate } = require('../text.js');

const BUDGET = 24;

const namedBranch = (cwd) => git(cwd, ['symbolic-ref', '--short', 'HEAD']);
const shortCommitOfDetachedHead = (cwd) => git(cwd, ['rev-parse', '--short', 'HEAD']);

function currentBranch(cwd) {
  try {
    try {
      return namedBranch(cwd);
    } catch {
      return shortCommitOfDetachedHead(cwd);
    }
  } catch {
    return '';
  }
}

module.exports = function gitBranch(data, cfg, ctx) {
  const branch = currentBranch(ctx.cwd);
  if (!branch) return null;
  const name = truncate(branch, BUDGET, G('ellipsis', cfg.style));
  return ctx.paint('fg.branch', `${G('branch', cfg.style)}${name}`);
};

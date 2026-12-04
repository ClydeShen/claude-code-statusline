'use strict';

const cp = require('child_process');

function git(cwd, args) {
  return cp
    .execFileSync('git', ['-C', cwd, ...args], {
      stdio: ['ignore', 'pipe', 'ignore'],
      windowsHide: true,
      timeout: 1000,
    })
    .toString()
    .trim();
}

module.exports = { git };

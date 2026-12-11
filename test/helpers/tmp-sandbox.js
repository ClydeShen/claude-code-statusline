'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');

const SANDBOX_PREFIX = 'statusline-test-';
const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), SANDBOX_PREFIX));
for (const name of ['TMPDIR', 'TEMP', 'TMP']) process.env[name] = sandbox;

process.on('exit', () => {
  try {
    fs.rmSync(sandbox, { recursive: true, force: true });
  } catch {
    return;
  }
});

module.exports = { sandbox, SANDBOX_PREFIX };

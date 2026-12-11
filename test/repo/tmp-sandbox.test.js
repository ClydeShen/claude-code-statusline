'use strict';
const test = require('node:test');
const assert = require('node:assert');
const os = require('os');
const path = require('path');

test('tests run inside a temp sandbox that is removed on exit (npm test preloads test/helpers/tmp-sandbox.js)', () => {
  assert.match(path.basename(os.tmpdir()), /^statusline-test-/);
});

'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { GLYPHS, SEPARATORS } = require('../../plugins/statusline-config/runtime/lib/theme.js');

const AUDIT = fs.readFileSync(path.join(__dirname, '../../docs/GLYPHS.md'), 'utf8');
const NON_ASCII = /[^ -~]/;
const NON_ASCII_ALL = /[^ -~]/g;

const valuesOf = (style) =>
  [...Object.values(GLYPHS), ...Object.values(SEPARATORS)].flatMap((entry) => entry[style]);

test('the text style is 7-bit ASCII', () => {
  const offenders = valuesOf('text').filter((value) => NON_ASCII.test(value));
  assert.deepStrictEqual(offenders, []);
});

test('every non-ASCII symbol-style glyph appears in the glyph audit (docs/GLYPHS.md)', () => {
  const chars = new Set(valuesOf('symbol').flatMap((value) => value.match(NON_ASCII_ALL) ?? []));
  const unaudited = [...chars].filter((char) => !AUDIT.includes(char));
  assert.deepStrictEqual(unaudited, []);
});

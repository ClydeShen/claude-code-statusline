#!/usr/bin/env node
'use strict';
const fs = require('fs');
const { execFileSync } = require('child_process');

const RANGES = [
  [0x3000, 0x303f],
  [0x3400, 0x4dbf],
  [0x4e00, 0x9fff],
  [0xf900, 0xfaff],
  [0xff00, 0xffef],
];
const CJK = new RegExp(
  '[' +
    RANGES.map(([a, b]) => String.fromCharCode(a) + '-' + String.fromCharCode(b)).join('') +
    ']',
);

let files = process.argv.slice(2);
if (files.length === 0) {
  files = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], { encoding: 'utf8' })
    .split('\0')
    .filter(Boolean);
}

let hits = 0;
for (const file of files) {
  let buf;
  try {
    buf = fs.readFileSync(file);
  } catch {
    continue;
  }
  if (buf.includes(0)) continue;
  buf
    .toString('utf8')
    .split(/\r?\n/)
    .forEach((line, i) => {
      const m = CJK.exec(line);
      if (m) {
        hits++;
        console.error(
          `${file}:${i + 1}: CJK character U+${m[0].codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`,
        );
      }
    });
}

if (hits) {
  console.error(
    `\n${hits} line(s) contain CJK text. Repository content must not contain CJK text.`,
  );
  process.exit(1);
}
console.log(`no-cjk check passed (${files.length} files).`);

#!/usr/bin/env node
'use strict';
const fs = require('fs');
const { execFileSync } = require('child_process');

const FORBIDDEN = [
  { name: 'em dash', re: /—/ },
  { name: 'curly quote', re: /[‘’“”]/ },
];

const files = execFileSync(
  'git',
  ['ls-files', '-co', '--exclude-standard', '-z', '*.md', '*.sh', '*.ps1'],
  {
    encoding: 'utf8',
  },
)
  .split('\0')
  .filter((file) => file && fs.existsSync(file));

let hits = 0;
for (const file of files) {
  fs.readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .forEach((line, i) => {
      for (const { name, re } of FORBIDDEN) {
        if (re.test(line)) {
          hits++;
          console.error(`${file}:${i + 1}: ${name}`);
        }
      }
    });
}

if (hits) {
  console.error(`\n${hits} prose style violation(s): use plain punctuation and straight quotes.`);
  process.exit(1);
}
console.log(`Prose check passed (${files.length} files).`);

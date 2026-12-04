#!/usr/bin/env node
'use strict';
const fs = require('fs');

const SHELL_FILES = ['install.sh', 'install.ps1'];

const isComment = (line) => /^\s*#/.test(line) || /^\s*<#/.test(line);

let hits = 0;
for (const file of SHELL_FILES) {
  if (!fs.existsSync(file)) continue;
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  let inBlock = false;
  lines.forEach((line, i) => {
    const startsBlock = /^\s*<#/.test(line);
    const endsBlock = /#>\s*$/.test(line);
    const isShebang = i === 0 && line.startsWith('#!');
    if (inBlock || (!isShebang && isComment(line))) {
      hits++;
      console.error(`${file}:${i + 1}: comment`);
    }
    if (startsBlock && !endsBlock) inBlock = true;
    else if (inBlock && endsBlock) inBlock = false;
  });
}

if (hits) {
  console.error(`\n${hits} comment line(s) in shell scripts. See CONTRIBUTING.md, Code rules.`);
  process.exit(1);
}
console.log('Shell comment check passed.');

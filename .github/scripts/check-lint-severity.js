#!/usr/bin/env node
'use strict';
const { ESLint } = require('eslint');

async function main() {
  const eslint = new ESLint();
  const results = await eslint.lintFiles(['.']);
  const offenders = new Map();
  for (const { filePath } of results) {
    const config = await eslint.calculateConfigForFile(filePath);
    for (const [rule, entry] of Object.entries(config?.rules ?? {})) {
      const severity = Array.isArray(entry) ? entry[0] : entry;
      if ((severity === 1 || severity === 'warn') && !offenders.has(rule)) {
        offenders.set(rule, filePath);
      }
    }
  }
  if (offenders.size) {
    for (const [rule, file] of offenders) console.error(`${rule}: severity "warn" (e.g. ${file})`);
    console.error('\nLint rules must be "off" or "error", never "warn".');
    process.exit(1);
  }
  console.log(`Lint severity check passed (${results.length} files).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

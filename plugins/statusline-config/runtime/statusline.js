'use strict';

const { stripBom, displayWidth, truncate, formatCountdown } = require('./lib/text.js');
const { COLORS, GLYPHS, SEPARATORS, applyStyle } = require('./lib/theme.js');
const { BAR_CHARSETS } = require('./lib/bars.js');
const { MODULE_META } = require('./lib/catalog.js');
const { DEFAULT_CONFIG, normalizeConfig, loadConfig } = require('./lib/config.js');
const { render: renderLine } = require('./lib/render.js');

function render(data, config, opts) {
  return renderLine(data, config ? normalizeConfig(config) : loadConfig(), opts);
}

const STDIN_TIMEOUT_MS = 3000;
const ignoreStreamError = () => {};

function readStdinData(input) {
  try {
    const data = JSON.parse(stripBom(input));
    return typeof data === 'object' && data !== null ? data : null;
  } catch {
    return null;
  }
}

function lineFor(input) {
  const data = readStdinData(input);
  if (!data) return '';
  try {
    return renderLine(data, loadConfig());
  } catch {
    return '';
  }
}

function main() {
  process.stdout.on('error', ignoreStreamError);
  let input = '';
  const stdinTimeout = setTimeout(() => process.exit(0), STDIN_TIMEOUT_MS);
  process.stdin.setEncoding('utf8');
  process.stdin.on('error', ignoreStreamError);
  process.stdin.on('data', (chunk) => {
    input += chunk;
  });
  process.stdin.on('end', () => {
    clearTimeout(stdinTimeout);
    const line = lineFor(input);
    if (line) process.stdout.write(line);
  });
}

if (require.main === module) main();

module.exports = {
  main,
  render,
  loadConfig,
  normalizeConfig,
  DEFAULT_CONFIG,
  MODULE_META,
  BAR_CHARSETS,
  SEPARATORS,
  applyStyle,
  COLORS,
  GLYPHS,
  displayWidth,
  truncate,
  formatCountdown,
};

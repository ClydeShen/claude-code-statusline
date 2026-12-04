'use strict';

const { G } = require('./theme.js');

const BAR_CHARSETS = {
  block: { fill: '█', empty: '░', repertoire: 'symbol' },
  shade: { fill: '▓', empty: '░', repertoire: 'symbol' },
  dot: { fill: '●', empty: '○', repertoire: 'symbol' },
  parallelogram: { fill: '▰', empty: '▱', repertoire: 'symbol' },
  braille: {
    fill: '⣿',
    empty: '⣀',
    partials: ['⣀', '⣄', '⣤', '⣦', '⣶', '⣷'],
    repertoire: 'symbol',
  },
  ascii: { fill: '#', empty: '.', repertoire: 'text' },
  equals: { fill: '=', empty: ' ', repertoire: 'text' },
};

const BARS = Object.keys(BAR_CHARSETS);

const BAR_WIDTH = 10;
const STEPS_PER_CELL = 6;

function barString(value, name, style) {
  let cs = BAR_CHARSETS[name];
  if (style === 'text' && cs.repertoire !== 'text') cs = BAR_CHARSETS.ascii;
  const open = G('bracket.open', style);
  const close = G('bracket.close', style);
  if (cs.partials) {
    const v = value == null ? 0 : Math.max(0, Math.min(100, value));
    const units = Math.floor((v * STEPS_PER_CELL) / BAR_WIDTH);
    const full = Math.floor(units / STEPS_PER_CELL);
    const cells =
      cs.fill.repeat(full) + (full < BAR_WIDTH ? cs.partials[units % STEPS_PER_CELL] : '');
    return `${open}${cells}${cs.empty.repeat(Math.max(0, BAR_WIDTH - 1 - full))}${close}`;
  }
  const n = value == null ? 0 : Math.max(0, Math.min(BAR_WIDTH, Math.floor(value / BAR_WIDTH)));
  return `${open}${cs.fill.repeat(n)}${cs.empty.repeat(BAR_WIDTH - n)}${close}`;
}

module.exports = { BAR_CHARSETS, BARS, barString };

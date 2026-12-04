'use strict';

const stripBom = (s) => (s.startsWith('﻿') ? s.slice(1) : s);

const MS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;
const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 1440;

const PICTO = /\p{Extended_Pictographic}/u;

const ZERO_WIDTH = /\ufe0f|\u200d|[\u0300-\u036f]/u;
const WIDE = /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\uff00-\uff60\uffe0-\uffe6]/u;

function charWidth(ch) {
  if (ZERO_WIDTH.test(ch)) return 0;
  if (PICTO.test(ch) || WIDE.test(ch)) return 2;
  return 1;
}

function displayWidth(str) {
  let w = 0;
  for (const ch of str) w += charWidth(ch);
  return w;
}

function truncate(str, budget, ellipsis) {
  if (displayWidth(str) <= budget) return str;
  const room = budget - displayWidth(ellipsis);
  let w = 0;
  let out = '';
  for (const ch of str) {
    const cw = charWidth(ch);
    if (w + cw > room) break;
    out += ch;
    w += cw;
  }
  return out + ellipsis;
}

function formatCountdown(resetsAt, nowMs) {
  const secs = resetsAt - nowMs / MS_PER_SECOND;
  if (!(secs > 0)) return 'now';
  const total = Math.ceil(secs / SECONDS_PER_MINUTE);
  const d = Math.floor(total / MINUTES_PER_DAY);
  const h = Math.floor((total % MINUTES_PER_DAY) / MINUTES_PER_HOUR);
  const m = total % MINUTES_PER_HOUR;
  if (d > 0) return `${d}d${h}h`;
  if (h > 0) return `${h}h${m}m`;
  return `${m}m`;
}

module.exports = { MS_PER_SECOND, stripBom, displayWidth, truncate, formatCountdown };

'use strict';

const fs = require('fs');
const path = require('path');
const { G, SLOT_COLORS } = require('../theme.js');
const { stripBom, truncate } = require('../text.js');

const SLOT_FILE = ['.claude', 'statusline.json'];
const MAX_BYTES = 65_536;
const BUDGET = 40;
const UNSAFE_ALL = /[\p{Cc}\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/gu;
const UNSAFE_ANY = /[\p{Cc}\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/u;
const LINK = /^https?:\/\/[^\s]+$/;

function readSlots(projectDir) {
  try {
    const file = path.join(projectDir, ...SLOT_FILE);
    if (fs.statSync(file).size > MAX_BYTES) return null;
    const doc = JSON.parse(stripBom(fs.readFileSync(file, 'utf8')));
    const slots = doc && doc.slots;
    return slots && typeof slots === 'object' && !Array.isArray(slots) ? slots : null;
  } catch {
    return null;
  }
}

function segment(entry, ctx) {
  if (!entry || typeof entry !== 'object' || typeof entry.text !== 'string') return '';
  const clean = entry.text.replace(UNSAFE_ALL, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  const text = truncate(clean, BUDGET, G('ellipsis', ctx.style));
  const link =
    ctx.links &&
    typeof entry.link === 'string' &&
    !UNSAFE_ANY.test(entry.link) &&
    LINK.test(entry.link)
      ? entry.link
      : '';
  const label = link ? `\x1b]8;;${link}\x1b\\${text}\x1b]8;;\x1b\\` : text;
  const token = Object.hasOwn(SLOT_COLORS, entry.color) ? SLOT_COLORS[entry.color] : null;
  return token ? ctx.paint(token, label) : label;
}

module.exports = function slot(data, cfg, ctx) {
  const slots = readSlots(ctx.projectDir);
  if (!slots) return null;
  const parts = Object.values(slots)
    .map((entry) => segment(entry, ctx))
    .filter(Boolean);
  return parts.length ? parts.join(ctx.separator) : null;
};

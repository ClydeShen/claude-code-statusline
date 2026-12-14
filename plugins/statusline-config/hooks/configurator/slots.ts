import type { ProjectSlots } from '../../types';

const BUDGET = 40;
const MAX_CHARS = 65_536;
const ELLIPSIS = '…';
const UNSAFE = /[\p{Cc}\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu;
const ZERO_WIDTH = /\ufe0f|\u200d|[\u0300-\u036f]/u;
const WIDE =
  /\p{Extended_Pictographic}|[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\uff00-\uff60\uffe0-\uffe6]/u;

export const NO_SLOTS: ProjectSlots = { entries: [], isInvalid: false, writer: '' };

const widthOf = (ch: string): number => (ZERO_WIDTH.test(ch) ? 0 : WIDE.test(ch) ? 2 : 1);

function cut(text: string): string {
  const chars = [...text];
  if (chars.reduce((sum, ch) => sum + widthOf(ch), 0) <= BUDGET) return text;
  let width = 0;
  let out = '';
  for (const ch of chars) {
    width += widthOf(ch);
    if (width > BUDGET - 1) break;
    out += ch;
  }
  return out + ELLIPSIS;
}

const textOf = (entry: unknown): string => {
  const text = (entry as { text?: unknown } | null)?.text;
  return typeof text === 'string' ? cut(text.replace(UNSAFE, ' ').replace(/\s+/g, ' ').trim()) : '';
};

export function slotsOf(file: string | undefined, writer: string): ProjectSlots {
  if (file === undefined) return { ...NO_SLOTS, writer };
  const invalid = { entries: [], isInvalid: true, writer };
  if (file.length > MAX_CHARS) return invalid;
  try {
    const { slots } = JSON.parse(file.replace(/^\ufeff/, '')) as { slots?: unknown };
    if (!slots || typeof slots !== 'object' || Array.isArray(slots)) return invalid;
    const entries = Object.entries(slots)
      .map(([name, entry]) => ({ name, text: textOf(entry) }))
      .filter((entry) => entry.text);
    return { entries, isInvalid: false, writer };
  } catch {
    return invalid;
  }
}

export function slotOption({ entries, isInvalid }: ProjectSlots): string {
  if (isInvalid) return 'invalid file';
  if (!entries.length) return 'empty';
  return entries.length === 1 ? '1 entry' : `${entries.length} entries`;
}

export const slotText = ({ entries }: ProjectSlots, separator: string): string =>
  entries.map((entry) => entry.text).join(separator);

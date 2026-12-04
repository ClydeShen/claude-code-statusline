'use strict';

const { barString } = require('../bars.js');
const { G, THRESHOLDS, levelOfUsed, severityText, unknownText } = require('../theme.js');
const { formatCountdown } = require('../text.js');

const level = (pct) => levelOfUsed(pct, THRESHOLDS.quota);

module.exports = function quota(data, cfg, ctx) {
  const rl = data.rate_limits;
  if (typeof rl !== 'object' || rl === null) return null;

  const { paint } = ctx;
  const st = cfg.style;
  const left = cfg.basis === 'left';
  const window = (w) => (typeof w?.used_percentage === 'number' ? w : null);
  const usedOf = (w) => Math.round(w.used_percentage);
  const shown = (w) => (left ? 100 - usedOf(w) : usedOf(w));
  const num = (w, suffix = '') =>
    w
      ? severityText(paint, `${shown(w)}%`, level(usedOf(w)), st, { suffix })
      : unknownText(paint, st);

  const five = window(rl.five_hour);
  const seven = window(rl.seven_day);
  const withWeek = cfg.mode === '5h+7d' || cfg.mode === '5h+7d+reset';
  const endSuffix = left ? G('left', st) : '';
  const head = paint('fg.muted', G('quota', st));
  const reset =
    five && typeof five.resets_at === 'number'
      ? paint('fg.muted', `${G('reset', st)}${formatCountdown(five.resets_at, ctx.now)}`)
      : '';

  let first;
  if (cfg.mode === 'bar') {
    first = five
      ? severityText(
          paint,
          `${barString(shown(five), cfg.bar, st)} ${shown(five)}%`,
          level(usedOf(five)),
          st,
          {
            suffix: endSuffix,
          },
        )
      : paint('fg.unknown', `${barString(null, cfg.bar, st)} ${G('unknown', st)}`);
  } else {
    first = num(five, withWeek ? '' : endSuffix);
  }

  const parts = [`${head}${first}`];
  if (cfg.mode === '5h+reset' || cfg.mode === 'bar' || cfg.mode === '5h+7d+reset') {
    if (reset) parts.push(reset);
  }
  if (withWeek) {
    parts.push(`${paint('fg.muted', G('week', st))}${num(seven)}${paint('fg.muted', endSuffix)}`);
  }
  return parts.join(' ');
};

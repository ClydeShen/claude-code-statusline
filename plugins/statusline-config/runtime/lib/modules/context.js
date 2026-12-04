'use strict';

const { barString } = require('../bars.js');
const { G, LEVELS, THRESHOLDS, levelOfUsed, severityText } = require('../theme.js');

const level = (used) => levelOfUsed(used, THRESHOLDS.context);

module.exports = function context(data, cfg, ctx) {
  const st = cfg.style;
  const used = ctx.contextUsage ? ctx.contextUsage.used : null;
  const left = cfg.basis === 'left';
  const suffix = left ? G('left', st) : '';

  if (cfg.mode === 'bar') {
    if (used == null) return ctx.paint('fg.unknown', `${barString(null, cfg.bar, st)} --%`);
    const value = left ? 100 - used : used;
    const lv = level(used);
    const emojiCrit = st === 'emoji' && lv === 'critical';
    const prefix = emojiCrit ? `${G('critical', st)} ` : '';
    return severityText(ctx.paint, `${prefix}${barString(value, cfg.bar, st)} ${value}%`, lv, st, {
      skipCritical: emojiCrit,
      suffix,
    });
  }

  if (used == null) {
    return ctx.paint('fg.unknown', `${G('ctx.label', st)}${G('ctx.unknown', st)}--%`);
  }
  const value = left ? 100 - used : used;
  const lv = level(used);
  const levelGlyphs = G('ctx.level', st);
  const lead = levelGlyphs.length ? `${levelGlyphs[LEVELS.indexOf(lv)]} ` : G('ctx.label', st);
  return severityText(ctx.paint, `${lead}${value}%`, lv, st, {
    skipCritical: st === 'emoji' && lv === 'critical',
    suffix,
  });
};

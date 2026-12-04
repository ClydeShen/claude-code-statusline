'use strict';

const { turnHitRate, sessionHitRate } = require('../cache-stats.js');
const { G, levelOfHitRate, severityText, unknownText } = require('../theme.js');

function sessionRate(data) {
  const pc = data.prompt_cache;
  if (pc && typeof pc === 'object') {
    const r = pc.hit_ratio;
    if (typeof r !== 'number' || Number.isNaN(r)) return null;
    return r > 1 ? r / 100 : r;
  }
  return sessionHitRate(data).rate;
}

module.exports = function cache(data, cfg, ctx) {
  const st = cfg.style;
  const rateSeg = (rate) => {
    if (rate == null) return unknownText(ctx.paint, st);
    const pct = Math.round(rate * 100);
    return severityText(ctx.paint, `${pct}%`, levelOfHitRate(pct), st);
  };
  const label = ctx.paint('fg.muted', G('cache', st));
  const sigma = ctx.paint('fg.muted', G('session', st));
  if (cfg.mode === 'turn') return `${label}${rateSeg(turnHitRate(data).rate)}`;
  if (cfg.mode === 'session') return `${label}${sigma}${rateSeg(sessionRate(data))}`;
  return `${label}${rateSeg(turnHitRate(data).rate)} ${sigma}${rateSeg(sessionRate(data))}`;
};

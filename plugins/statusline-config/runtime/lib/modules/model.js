'use strict';

const { G } = require('../theme.js');

module.exports = function model(data, cfg, ctx) {
  const name = data.model?.display_name || '?';
  const effort = cfg.mode === 'full' ? data.effort?.level : null;
  const open = G('bracket.open', 'symbol');
  const close = G('bracket.close', 'symbol');
  if (!effort) return ctx.paint('fg.model', `${open}${name}${close}`);
  return (
    ctx.paint('fg.model', `${open}${name} `) +
    ctx.paint('fg.muted', `- ${effort}`) +
    ctx.paint('fg.model', close)
  );
};

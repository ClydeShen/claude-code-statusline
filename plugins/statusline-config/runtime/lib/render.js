'use strict';

const { makePaint, SEPARATORS } = require('./theme.js');
const { contextUsage, writeBridge } = require('./context-usage.js');

const MODULES = {
  model: require('./modules/model.js'),
  dir: require('./modules/directory.js'),
  branch: require('./modules/git-branch.js'),
  context: require('./modules/context.js'),
  cache: require('./modules/cache.js'),
  quota: require('./modules/quota.js'),
  account: require('./modules/account.js'),
};

function segmentOrNull(moduleConfig, data, ctx) {
  try {
    return MODULES[moduleConfig.id](data, moduleConfig, ctx);
  } catch {
    return null;
  }
}

function render(data, config, opts = {}) {
  const env = opts.env || process.env;
  const paint = makePaint(env);

  const usage = contextUsage(data);
  if (usage) writeBridge(data.session_id || '', usage);

  const ctx = {
    paint,
    env,
    links: config.links,
    now: opts.now ?? Date.now(),
    cwd: data.workspace?.current_dir || data.cwd || process.cwd(),
    contextUsage: usage,
  };

  const parts = [];
  for (const m of config.modules) {
    if (!m.enabled) continue;
    const segment = segmentOrNull(m, data, ctx);
    if (segment) parts.push(segment);
  }
  return parts.join(paint('fg.muted', SEPARATORS[config.separator][config.style]));
}

module.exports = { render, MODULES };

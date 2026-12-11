'use strict';

const { MS_PER_SECOND } = require('./text.js');
const { writeState } = require('./state-files.js');

const DEFAULT_CONTEXT_TOKENS = 1_000_000;
const AUTO_COMPACT_BUFFER_PCT = 16.5;
const BRIDGE_KIND = 'ctx';

function contextUsage(data) {
  const remaining = data.context_window?.remaining_percentage;
  if (typeof remaining !== 'number') return null;

  const totalCtx = data.context_window?.total_tokens || DEFAULT_CONTEXT_TOKENS;
  const acw = parseInt(process.env.CLAUDE_CODE_AUTO_COMPACT_WINDOW || '0', 10);
  const bufferPct = acw > 0 ? Math.min(100, (acw / totalCtx) * 100) : AUTO_COMPACT_BUFFER_PCT;

  const usableRemaining = Math.max(0, ((remaining - bufferPct) / (100 - bufferPct)) * 100);
  const used = Math.max(0, Math.min(100, Math.round(100 - usableRemaining)));
  return { used, remaining };
}

function writeBridge(session, usage) {
  return writeState(BRIDGE_KIND, session, {
    session_id: session,
    remaining_percentage: usage.remaining,
    used_pct: Math.round(100 - usage.remaining),
    timestamp: Math.floor(Date.now() / MS_PER_SECOND),
  });
}

module.exports = { contextUsage, writeBridge, BRIDGE_KIND };

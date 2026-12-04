'use strict';
const { MS_PER_SECOND, stripBom } = require('./lib/text.js');

const fs = require('fs');
const os = require('os');
const path = require('path');

const WARN_AT_REMAINING_PCT = 35;
const CRITICAL_AT_REMAINING_PCT = 25;
const STDIN_TIMEOUT_MS = 10000;
const STALE_SECONDS = 60;
const DEBOUNCE_CALLS = 5;

let input = '';
const stdinTimeout = setTimeout(() => process.exit(0), STDIN_TIMEOUT_MS);
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  input += chunk;
});
process.stdin.on('end', () => {
  clearTimeout(stdinTimeout);
  const data = readHookInput(input);
  if (!data) process.exit(0);
  try {
    run(data);
  } catch {
    process.exit(0);
  }
});

function readHookInput(text) {
  try {
    return JSON.parse(stripBom(text));
  } catch {
    return null;
  }
}

function run(data) {
  const sessionId = data.session_id;
  if (!sessionId || /[/\\]|\.\./.test(sessionId)) return process.exit(0);

  const metricsPath = path.join(os.tmpdir(), `claude-ctx-${sessionId}.json`);
  if (!fs.existsSync(metricsPath)) return process.exit(0);

  const metrics = readBridge(metricsPath);
  if (!metrics) return process.exit(0);

  const now = Math.floor(Date.now() / MS_PER_SECOND);
  if (metrics.timestamp && now - metrics.timestamp > STALE_SECONDS) return process.exit(0);

  const remaining = metrics.remaining_percentage;
  const usedPct = metrics.used_pct;
  if (remaining > WARN_AT_REMAINING_PCT) return process.exit(0);

  checkAndWarn(sessionId, remaining, usedPct);
}

function readBridge(metricsPath) {
  try {
    return JSON.parse(fs.readFileSync(metricsPath, 'utf8'));
  } catch {
    return null;
  }
}

function readWarnData(warnPath) {
  if (!fs.existsSync(warnPath)) return null;
  try {
    return JSON.parse(fs.readFileSync(warnPath, 'utf8'));
  } catch {
    return null;
  }
}

function checkAndWarn(sessionId, remaining, usedPct) {
  const warnPath = path.join(os.tmpdir(), `claude-ctx-${sessionId}-warned.json`);
  const saved = readWarnData(warnPath);
  const firstWarn = saved === null;
  const warnData = saved ?? { callsSinceWarn: 0, lastLevel: null };

  warnData.callsSinceWarn = (warnData.callsSinceWarn || 0) + 1;

  const isCritical = remaining <= CRITICAL_AT_REMAINING_PCT;
  const currentLevel = isCritical ? 'critical' : 'warning';
  const severityJump = currentLevel === 'critical' && warnData.lastLevel === 'warning';

  if (!firstWarn && warnData.callsSinceWarn < DEBOUNCE_CALLS && !severityJump) {
    fs.writeFileSync(warnPath, JSON.stringify(warnData));
    return process.exit(0);
  }

  warnData.callsSinceWarn = 0;
  warnData.lastLevel = currentLevel;
  fs.writeFileSync(warnPath, JSON.stringify(warnData));

  const message = isCritical
    ? `CONTEXT CRITICAL: Context usage at ${usedPct}% (remaining: ${remaining.toFixed(0)}%). Context is nearly exhausted. Inform the user immediately and recommend running /compact before continuing. Do not start new tasks.`
    : `CONTEXT WARNING: Context usage at ${usedPct}% (remaining: ${remaining.toFixed(0)}%). Avoid starting new complex tasks. Consider running /compact at a natural stopping point to continue with a fresh context window.`;

  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PostToolUse',
        additionalContext: message,
      },
    }),
  );
}

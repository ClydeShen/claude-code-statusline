'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

const STATE_DIR_NAME = 'claude-statusline';
const PRUNE_MARKER = '.last-prune';
const PRUNE_EVERY_MS = 86_400_000;
const KEEP_MS = 604_800_000;
const MAX_FILES = 500;

const stateDir = () => path.join(os.tmpdir(), STATE_DIR_NAME);

function statePath(kind, session) {
  if (typeof session !== 'string' || !session) return null;
  if (/[/\\]/.test(session) || session.includes('..')) return null;
  return path.join(stateDir(), `${kind}-${session}.json`);
}

function readState(kind, session) {
  const file = statePath(kind, session);
  if (!file) return null;
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function writeState(kind, session, value, now = Date.now()) {
  const file = statePath(kind, session);
  if (!file) return false;
  try {
    fs.mkdirSync(stateDir(), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(value));
    fs.renameSync(tmp, file);
  } catch {
    return false;
  }
  prune(now);
  return true;
}

function mtimeOf(file) {
  try {
    return fs.statSync(file).mtimeMs;
  } catch {
    return null;
  }
}

function remove(file) {
  try {
    fs.unlinkSync(file);
  } catch {
    return;
  }
}

function prune(now = Date.now()) {
  const dir = stateDir();
  const marker = path.join(dir, PRUNE_MARKER);
  const last = mtimeOf(marker);
  if (last !== null && now - last < PRUNE_EVERY_MS) return false;
  try {
    fs.writeFileSync(marker, '');
    fs.utimesSync(marker, new Date(now), new Date(now));
    const kept = [];
    for (const name of fs.readdirSync(dir)) {
      if (name === PRUNE_MARKER) continue;
      const file = path.join(dir, name);
      const mtime = mtimeOf(file);
      if (mtime === null) continue;
      if (now - mtime > KEEP_MS) remove(file);
      else kept.push({ file, mtime });
    }
    kept.sort((a, b) => b.mtime - a.mtime);
    for (const { file } of kept.slice(MAX_FILES)) remove(file);
  } catch {
    return false;
  }
  return true;
}

module.exports = { stateDir, statePath, readState, writeState, prune, KEEP_MS, MAX_FILES };

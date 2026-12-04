'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

const BYTES_PER_KIB = 1024;
const CHUNK = BYTES_PER_KIB * BYTES_PER_KIB;
const MAX_IDS = 50;

function empty() {
  return { rate: null, read: 0, creation: 0, input: 0 };
}

function num(v) {
  return typeof v === 'number' && isFinite(v) && v > 0 ? v : 0;
}

function result(input, creation, read) {
  const denom = input + creation + read;
  return { rate: denom > 0 ? read / denom : null, read, creation, input };
}

function turnHitRate(data) {
  try {
    const u = data && data.context_window && data.context_window.current_usage;
    if (!u || typeof u !== 'object') return empty();
    return result(
      num(u.input_tokens),
      num(u.cache_creation_input_tokens),
      num(u.cache_read_input_tokens),
    );
  } catch {
    return empty();
  }
}

function cachePathFor(sessionId) {
  if (typeof sessionId !== 'string' || !sessionId) return null;
  if (/[/\\]/.test(sessionId) || sessionId.includes('..')) return null;
  return path.join(os.tmpdir(), 'claude-cache-stats-' + sessionId + '.json');
}

const freshState = (transcriptPath) => ({
  path: transcriptPath,
  offset: 0,
  sums: { read: 0, creation: 0, input: 0 },
  lastIds: [],
});

function readSavedState(cacheFile, transcriptPath) {
  try {
    const s = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
    if (
      s &&
      s.path === transcriptPath &&
      Number.isFinite(s.offset) &&
      s.offset >= 0 &&
      s.sums &&
      Array.isArray(s.lastIds)
    ) {
      return {
        path: s.path,
        offset: s.offset,
        sums: { read: num(s.sums.read), creation: num(s.sums.creation), input: num(s.sums.input) },
        lastIds: s.lastIds.slice(-MAX_IDS),
      };
    }
  } catch {
    return null;
  }
  return null;
}

const loadState = (cacheFile, transcriptPath) =>
  readSavedState(cacheFile, transcriptPath) ?? freshState(transcriptPath);

function saveState(cacheFile, state) {
  try {
    fs.writeFileSync(cacheFile, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

function readTranscriptLine(buf) {
  try {
    return JSON.parse(buf.toString('utf8'));
  } catch {
    return null;
  }
}

function processLine(buf, state, seen) {
  if (buf.indexOf('"usage"') === -1) return;
  const obj = readTranscriptLine(buf);
  if (!obj || obj.isSidechain === true) return;
  const msg = obj.message;
  const u = msg && msg.usage;
  if (!u || typeof u !== 'object') return;
  const id = (msg && msg.id) || obj.requestId;
  if (id) {
    if (seen.has(id)) return;
    seen.add(id);
    state.lastIds.push(id);
    if (state.lastIds.length > MAX_IDS) state.lastIds.shift();
  }
  state.sums.read += num(u.cache_read_input_tokens);
  state.sums.creation += num(u.cache_creation_input_tokens);
  state.sums.input += num(u.input_tokens);
}

function scan(fd, state, size) {
  const seen = new Set(state.lastIds);
  const chunk = Buffer.allocUnsafe(CHUNK);
  let pos = state.offset;
  let carry = Buffer.alloc(0);
  while (pos < size) {
    const n = fs.readSync(fd, chunk, 0, Math.min(CHUNK, size - pos), pos);
    if (n <= 0) break;
    pos += n;
    let data = carry.length
      ? Buffer.concat([carry, chunk.subarray(0, n)])
      : Buffer.from(chunk.subarray(0, n));
    const last = data.lastIndexOf(0x0a);
    if (last === -1) {
      carry = data;
      continue;
    }
    let start = 0;
    while (start <= last) {
      const nl = data.indexOf(0x0a, start);
      if (nl > start) processLine(data.subarray(start, nl), state, seen);
      start = nl + 1;
    }
    carry = data.subarray(last + 1);
    state.offset = pos - carry.length;
  }
}

function sessionHitRate(data) {
  try {
    const tp = data && data.transcript_path;
    const cacheFile = cachePathFor(data && data.session_id);
    if (typeof tp !== 'string' || !tp || !cacheFile) return empty();

    const fd = fs.openSync(tp, 'r');
    let state;
    try {
      const size = fs.fstatSync(fd).size;
      state = loadState(cacheFile, tp);
      if (size < state.offset) {
        state = freshState(tp);
      }
      scan(fd, state, size);
    } finally {
      fs.closeSync(fd);
    }
    saveState(cacheFile, state);
    return result(state.sums.input, state.sums.creation, state.sums.read);
  } catch {
    return empty();
  }
}

module.exports = { turnHitRate, sessionHitRate };

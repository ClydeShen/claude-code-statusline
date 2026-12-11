'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const {
  turnHitRate,
  sessionHitRate,
} = require('../../plugins/statusline-config/runtime/lib/cache-stats.js');
const { statePath } = require('../../plugins/statusline-config/runtime/lib/state-files.js');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cs-test-'));
let n = 0;
function setup() {
  const sid = 'test-' + process.pid + '-' + ++n;
  const file = path.join(dir, sid + '.jsonl');
  fs.writeFileSync(file, '');
  const data = { transcript_path: file, session_id: sid };
  return { sid, file, data };
}
function line(id, u, extra) {
  return (
    JSON.stringify(
      Object.assign(
        {
          type: 'assistant',
          isSidechain: false,
          requestId: 'req_' + id,
          message: {
            id,
            role: 'assistant',
            usage: {
              input_tokens: u[0],
              cache_creation_input_tokens: u[1],
              cache_read_input_tokens: u[2],
              output_tokens: 5,
            },
          },
        },
        extra || {},
      ),
    ) + '\n'
  );
}
function cleanup(sid) {
  fs.rmSync(statePath('cache-stats', sid), { force: true });
}
function cacheOf(sid) {
  return JSON.parse(fs.readFileSync(statePath('cache-stats', sid), 'utf8'));
}

test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

test('turn: normal rate math', () => {
  const r = turnHitRate({
    context_window: {
      current_usage: {
        input_tokens: 10,
        cache_creation_input_tokens: 90,
        cache_read_input_tokens: 900,
        output_tokens: 3,
      },
    },
  });
  assert.strictEqual(r.rate, 0.9);
  assert.deepStrictEqual([r.input, r.creation, r.read], [10, 90, 900]);
});

test('turn: null / zeros / missing -> rate null', () => {
  assert.strictEqual(turnHitRate({ context_window: { current_usage: null } }).rate, null);
  assert.strictEqual(
    turnHitRate({
      context_window: {
        current_usage: {
          input_tokens: 0,
          cache_creation_input_tokens: 0,
          cache_read_input_tokens: 0,
          output_tokens: 0,
        },
      },
    }).rate,
    null,
  );
  assert.strictEqual(turnHitRate({}).rate, null);
  assert.strictEqual(turnHitRate(null).rate, null);
});

test('session: dedupes duplicate message ids', () => {
  const { sid, file, data } = setup();
  fs.writeFileSync(
    file,
    line('m1', [1, 10, 89]) +
      line('m1', [1, 10, 89]) +
      line('m1', [1, 10, 89]) +
      line('m2', [2, 0, 98]),
  );
  const r = sessionHitRate(data);
  assert.deepStrictEqual([r.input, r.creation, r.read], [3, 10, 187]);
  assert.ok(Math.abs(r.rate - 187 / 200) < 1e-12);
  cleanup(sid);
});

test('session: falls back to requestId, skips sidechain and no-usage lines', () => {
  const { sid, file, data } = setup();
  const noId =
    JSON.stringify({
      type: 'assistant',
      requestId: 'r1',
      message: {
        usage: { input_tokens: 5, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
      },
    }) + '\n';
  fs.writeFileSync(
    file,
    noId +
      noId +
      line('s1', [100, 100, 100], { isSidechain: true }) +
      JSON.stringify({ type: 'user', message: { content: 'hi' } }) +
      '\n' +
      'not json\n',
  );
  const r = sessionHitRate(data);
  assert.deepStrictEqual([r.input, r.creation, r.read], [5, 0, 0]);
  assert.strictEqual(r.rate, 0);
  cleanup(sid);
});

test('session: incremental append advances offset', () => {
  const { sid, file, data } = setup();
  fs.writeFileSync(file, line('a', [1, 0, 9]));
  const r1 = sessionHitRate(data);
  assert.strictEqual(r1.read, 9);
  const off1 = cacheOf(sid).offset;
  assert.strictEqual(off1, fs.statSync(file).size);
  fs.appendFileSync(file, line('a', [1, 0, 9]) + line('b', [0, 10, 90]));
  const r2 = sessionHitRate(data);
  assert.deepStrictEqual([r2.input, r2.creation, r2.read], [1, 10, 99]);
  assert.ok(cacheOf(sid).offset > off1);
  assert.strictEqual(cacheOf(sid).offset, fs.statSync(file).size);
  cleanup(sid);
});

test('session: partial trailing line is deferred', () => {
  const { sid, file, data } = setup();
  const full = line('p2', [0, 0, 50]);
  fs.writeFileSync(file, line('p1', [0, 0, 10]) + full.slice(0, 40));
  const r1 = sessionHitRate(data);
  assert.strictEqual(r1.read, 10);
  assert.strictEqual(cacheOf(sid).offset, Buffer.byteLength(line('p1', [0, 0, 10])));
  fs.appendFileSync(file, full.slice(40));
  const r2 = sessionHitRate(data);
  assert.strictEqual(r2.read, 60);
  cleanup(sid);
});

test('session: multi-byte UTF-8 and partial split are safe', () => {
  const { sid, file, data } = setup();
  const l = line('u1', [0, 0, 7], {
    note: String.fromCodePoint(0x65e5, 0x672c, 0x8a9e, 0x1f389).repeat(20),
  });
  const buf = Buffer.from(l, 'utf8');
  fs.writeFileSync(file, buf.subarray(0, 60));
  assert.strictEqual(sessionHitRate(data).rate, null);
  fs.appendFileSync(file, buf.subarray(60));
  assert.strictEqual(sessionHitRate(data).read, 7);
  cleanup(sid);
});

test('session: truncation resets from scratch', () => {
  const { sid, file, data } = setup();
  fs.writeFileSync(file, line('x1', [0, 0, 100]) + line('x2', [0, 0, 100]));
  assert.strictEqual(sessionHitRate(data).read, 200);
  fs.writeFileSync(file, line('y1', [10, 0, 0]));
  const r = sessionHitRate(data);
  assert.deepStrictEqual([r.input, r.creation, r.read], [10, 0, 0]);
  cleanup(sid);
});

test('session: path change resets', () => {
  const { sid, file, data } = setup();
  fs.writeFileSync(file, line('q1', [0, 0, 100]));
  assert.strictEqual(sessionHitRate(data).read, 100);
  const file2 = path.join(dir, sid + '-b.jsonl');
  fs.writeFileSync(file2, line('q2', [0, 0, 5]) + line('q3', [5, 0, 0]));
  const r = sessionHitRate({ transcript_path: file2, session_id: sid });
  assert.deepStrictEqual([r.input, r.read], [5, 5]);
  cleanup(sid);
});

test('session: errors never throw', () => {
  const bad = { rate: null, read: 0, creation: 0, input: 0 };
  assert.deepStrictEqual(
    sessionHitRate({ transcript_path: path.join(dir, 'nope.jsonl'), session_id: 'zz-missing' }),
    bad,
  );
  assert.deepStrictEqual(
    sessionHitRate({ transcript_path: __filename, session_id: '../evil' }),
    bad,
  );
  assert.deepStrictEqual(sessionHitRate({ transcript_path: __filename, session_id: 'a/b' }), bad);
  assert.deepStrictEqual(sessionHitRate({ transcript_path: __filename, session_id: 'a\\b' }), bad);
  assert.deepStrictEqual(sessionHitRate(null), bad);
  assert.deepStrictEqual(sessionHitRate({}), bad);
});

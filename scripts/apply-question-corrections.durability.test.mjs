import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as writer from './apply-question-corrections.mjs';

function fakeFs(failAt) {
  const calls = [];
  return {
    calls,
    mkdirSync: (path, options) => calls.push(['mkdir', path, options]),
    openSync: (path, flags, mode) => { calls.push(['open', path, flags, mode]); return flags === 'wx' ? 10 : 11; },
    writeFileSync: (fd, text) => calls.push(['write', fd, text]),
    fsyncSync: fd => { calls.push(['sync', fd]); if (fd === failAt) throw new Error('injected fsync failure'); },
    closeSync: fd => calls.push(['close', fd]),
  };
}

test('durable evidence syncs the file and its directory, using private exclusive creation', () => {
  assert.equal(typeof writer.durableJson, 'function');
  const io = fakeFs();
  writer.durableJson('/private/question-evidence.json', { mode: 'prepared' }, io);
  assert.deepEqual(io.calls.filter(x => x[0] === 'sync'), [['sync', 10], ['sync', 11]]);
  assert.deepEqual(io.calls.filter(x => x[0] === 'close'), [['close', 10], ['close', 11]]);
  assert.deepEqual(io.calls.find(x => x[0] === 'open'), ['open', '/private/question-evidence.json', 'wx', 0o600]);
});

test('file fsync failure is surfaced and the handle is closed', () => {
  assert.equal(typeof writer.durableJson, 'function');
  const io = fakeFs(10);
  assert.throws(() => writer.durableJson('/private/question-evidence.json', {}, io), /injected fsync failure/);
  assert.ok(io.calls.some(x => x[0] === 'close' && x[1] === 10));
});

test('directory fsync failure is surfaced and the handle is closed', () => {
  assert.equal(typeof writer.durableJson, 'function');
  const io = fakeFs(11);
  assert.throws(() => writer.durableJson('/private/question-evidence.json', {}, io), /injected fsync failure/);
  assert.ok(io.calls.some(x => x[0] === 'close' && x[1] === 11));
});

test('real evidence is complete, mode 0600 and refuses overwrite', t => {
  assert.equal(typeof writer.durableJson, 'function');
  const dir = mkdtempSync(join(tmpdir(), 'q360-evidence-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'receipt.json');
  writer.durableJson(file, { plan: 'original', mode: 'prepared' });
  assert.equal(statSync(file).mode & 0o777, 0o600);
  assert.equal(statSync(dir).mode & 0o777, 0o700);
  assert.throws(() => writer.durableJson(file, { plan: 'overwrite' }), /EEXIST/);
  assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), { plan: 'original', mode: 'prepared' });
  assert.ok(readFileSync(file, 'utf8').endsWith('\n'));
});

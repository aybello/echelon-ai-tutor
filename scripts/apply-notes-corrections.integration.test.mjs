import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mysql from 'mysql2/promise';
import { mkdtempSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { applyCorrections } from './apply-notes-corrections.mjs';

const url = process.env.NOTES_TEST_DATABASE_URL;
assert.equal(process.env.NOTES_TEST_DATABASE_ACK, 'DISPOSABLE_LOCAL_ONLY');
assert.equal(process.env.NODE_ENV, 'test');
assert.ok(url, 'An explicit disposable database URL is required');
const parsed = new URL(url);
assert.equal(parsed.protocol, 'mysql:');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname), 'Never connect to a remote database');
assert.equal(process.env.DATABASE_CUTOVER_USE_EXTERNAL_TARGET, undefined);
assert.equal(process.env.EXTERNAL_DATABASE_URL, undefined);
const dir = mkdtempSync(join(tmpdir(), 'notes-real-db-'));
const hash = s => createHash('sha256').update(s).digest('hex');
const fixes = ['bank-a', 'bank-b'].map(bankKey => ({ bankKey, module: 'Pumps', old: 'Old unit statement.', new: 'Correct unit statement.', reason: 'synthetic fixture' }));
const original = JSON.stringify({ Pumps: { text: 'Old unit statement.', untouched: 'Preserve this.' }, Other: { text: 'Do not change.' } });
let observer;
const connect = async () => {
  const c = await mysql.createConnection(url);
  const [[v]] = await c.query('SELECT VERSION() AS version');
  if (/tidb/i.test(v.version)) await c.query("SET SESSION tidb_txn_mode = 'pessimistic'");
  return c;
};
const wrap = (conn, overrides) => new Proxy(conn, { get(target, key) { return overrides[key] ?? (typeof target[key] === 'function' ? target[key].bind(target) : target[key]); } });
const get = async key => { const [rows] = await observer.execute('SELECT overviewsJson FROM module_overviews WHERE bankKey = ?', [key]); return rows[0]?.overviewsJson; };
const evidence = name => join(dir, name + '.json');
const dry = async (name, corrections = fixes) => {
  const c = await connect();
  try { return await applyCorrections({ conn: c, corrections, evidencePath: evidence(name) }); }
  finally { await c.end(); }
};
before(async () => {
  observer = await connect();
  await observer.query('CREATE TABLE module_overviews (bankKey VARCHAR(100) PRIMARY KEY, overviewsJson TEXT NOT NULL)');
});
after(async () => { await observer?.end(); });
beforeEach(async () => {
  await observer.query('DELETE FROM module_overviews');
  for (const key of ['bank-a', 'bank-b', 'unrelated']) await observer.execute('INSERT INTO module_overviews VALUES (?, ?)', [key, original]);
});

test('real dry-run rollback, exact apply, preserved unrelated row and durable private preimage', async () => {
  const plan = await dry('dry-exact');
  assert.equal(await get('bank-a'), original);
  const c = await connect();
  try {
    const path = evidence('apply-exact');
    const checked = wrap(c, { execute: async (sql, params) => {
      if (sql.startsWith('UPDATE')) {
        const saved = JSON.parse(readFileSync(path));
        assert.equal(saved.rawPreimage['bank-a'], original);
        assert.equal(saved.after['bank-a'], hash(params[0]));
        assert.equal(statSync(path).mode & 0o777, 0o600);
      }
      return c.execute(sql, params);
    } });
    const done = await applyCorrections({ conn: checked, corrections: fixes, apply: true, expectedPlan: plan.plan, evidencePath: path });
    for (const key of ['bank-a', 'bank-b']) {
      const text = await get(key); assert.equal(hash(text), done.after[key]);
      assert.equal(JSON.parse(text).Pumps.text, fixes[0].new);
      assert.equal(JSON.parse(text).Other.text, 'Do not change.');
    }
    assert.equal(await get('unrelated'), original);
    assert.equal(JSON.parse(readFileSync(path + '.committed.json')).mode, 'committed');
  } finally { await c.end(); }
});

test('wrong digest refuses all real writes', async () => {
  const c = await connect();
  try { await assert.rejects(applyCorrections({ conn: c, corrections: fixes, apply: true, expectedPlan: '0'.repeat(64), evidencePath: evidence('wrong') }), /changed since the dry run/); }
  finally { await c.end(); }
  assert.equal(await get('bank-a'), original); assert.equal(await get('bank-b'), original);
});

test('an exact-text mismatch refuses the entire real transaction', async () => {
  const c = await connect();
  try { await assert.rejects(applyCorrections({ conn: c, corrections: [fixes[0], { ...fixes[1], old: 'Absent statement.' }], apply: true, expectedPlan: '0'.repeat(64), evidencePath: evidence('mismatch') }), /found it 0 times/); }
  finally { await c.end(); }
  assert.equal(await get('bank-a'), original);
});

test('second-write failure rolls back the already executed first UPDATE', async () => {
  const plan = await dry('dry-rollback'); const c = await connect(); let writes = 0;
  try {
    const faulty = wrap(c, { execute: async (sql, params) => {
      if (sql.startsWith('UPDATE') && ++writes === 2) throw new Error('synthetic second-write failure');
      return c.execute(sql, params);
    } });
    await assert.rejects(applyCorrections({ conn: faulty, corrections: fixes, apply: true, expectedPlan: plan.plan, evidencePath: evidence('rollback') }), /second-write failure/);
    assert.equal(writes, 2);
  } finally { await c.end(); }
  assert.equal(await get('bank-a'), original); assert.equal(await get('bank-b'), original);
});

test('failure to persist before evidence prevents every real update', async () => {
  const plan = await dry('dry-evidence'); const c = await connect();
  try { await assert.rejects(applyCorrections({ conn: c, corrections: fixes, apply: true, expectedPlan: plan.plan, evidencePath: evidence('evidence'), persist: () => { throw new Error('before evidence unavailable'); } }), /before evidence unavailable/); }
  finally { await c.end(); }
  assert.equal(await get('bank-a'), original); assert.equal(await get('bank-b'), original);
});

test('exclusive evidence path collision prevents every real update', async () => {
  const plan = await dry('collision'); const c = await connect();
  try { await assert.rejects(applyCorrections({ conn: c, corrections: fixes, apply: true, expectedPlan: plan.plan, evidencePath: evidence('collision') }), /EEXIST/); }
  finally { await c.end(); }
  assert.equal(await get('bank-a'), original);
});

test('post-commit evidence failure stays committed with verifiable actual hashes', async () => {
  const plan = await dry('dry-after-failure'); const c = await connect();
  try {
    const done = await applyCorrections({ conn: c, corrections: fixes, apply: true, expectedPlan: plan.plan, evidencePath: evidence('after-failure'), persist: path => { if (path.endsWith('.committed.json')) throw new Error('post-commit disk failure'); } });
    assert.equal(done.mode, 'committed'); assert.equal(done.evidenceStatus, 'post-commit-write-failed');
    assert.equal(hash(await get('bank-a')), done.after['bank-a']);
  } finally { await c.end(); }
});

test('lost acknowledgement after actual COMMIT is uncertain, not rollback or a retry', async () => {
  const plan = await dry('dry-unknown'); const c = await connect(); let receipt;
  try {
    const uncertain = wrap(c, { commit: async () => { await c.commit(); throw new Error('synthetic lost acknowledgement'); } });
    await assert.rejects(applyCorrections({ conn: uncertain, corrections: fixes, apply: true, expectedPlan: plan.plan, evidencePath: evidence('unknown') }), error => {
      assert.equal(error.code, 'NOTES_COMMIT_OUTCOME_UNKNOWN'); receipt = error.receipt; return /Do not retry/.test(error.message);
    });
    assert.equal(hash(await get('bank-a')), receipt.after['bank-a']);
    assert.notEqual(hash(await get('bank-a')), receipt.before['bank-a']);
  } finally { await c.end(); }
});

test('concurrent apply blocks on the row lock and refuses the stale second plan', { timeout: 15000 }, async () => {
  const plan = await dry('dry-race', [fixes[0]]); const a = await connect(), b = await connect();
  let unlock; const gate = new Promise(resolve => { unlock = resolve; });
  let locked; const ready = new Promise(resolve => { locked = resolve; });
  let paused = false, secondFinished = false;
  const guarded = wrap(a, { execute: async (sql, params) => {
    const result = await a.execute(sql, params);
    if (!paused && sql.includes('FOR UPDATE')) { paused = true; locked(); await gate; }
    return result;
  } });
  const first = applyCorrections({ conn: guarded, corrections: [fixes[0]], apply: true, expectedPlan: plan.plan, evidencePath: evidence('race-first') });
  await ready;
  const second = applyCorrections({ conn: b, corrections: [fixes[0]], apply: true, expectedPlan: plan.plan, evidencePath: evidence('race-second') }).then(v => { secondFinished = true; return { value: v }; }, error => { secondFinished = true; return { error }; });
  try {
    await new Promise(resolve => setTimeout(resolve, 200)); assert.equal(secondFinished, false);
    unlock(); const done = await first; const stale = await second;
    assert.match(stale.error?.message ?? '', /found it 0 times|changed since the dry run/);
    assert.equal(hash(await get('bank-a')), done.after['bank-a']);
    assert.equal(await get('unrelated'), original);
  } finally { unlock(); await Promise.allSettled([first, second]); await a.end(); await b.end(); }
});

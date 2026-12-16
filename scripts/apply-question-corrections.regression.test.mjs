import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyQuestionCorrections, loadCorrections, planQuestionCorrections } from './apply-question-corrections.mjs';

// All database rows below are synthetic. The only repository content read is the
// authored corrections file, in the final test. Never resolve a production URL.
const clone = value => structuredClone(value);
const expected = {
  question: 'Synthetic plant receives raw flow plus an external load. Find effluent.',
  options: ['12 units', '14 units', '16 units'],
  correctIndex: 0,
  explanation: 'Synthetic original explanation.',
};
const oldSteps = [{ l: 'Boundary', c: 'Count raw flow and internal recycle.' }, { l: 'Result', c: '12 units' }];
const newSteps = [{ l: 'Boundary', c: 'Count raw flow and external hauled waste.' }, { l: 'Result', c: '12 units' }];
const correction = (over = {}) => ({ bankKey: 'synthetic-bank', questionNum: 10, expected: clone(expected), set: { correctIndex: 1 }, ...clone(over) });
const stepCorrection = () => correction({ expected: { ...clone(expected), steps: clone(oldSteps) }, set: { explanation: 'Synthetic hauled-waste explanation.', steps: clone(newSteps) } });
const row = (over = {}) => ({ id: 1, bankKey: 'synthetic-bank', questionNum: 10, ...clone(expected), options: JSON.stringify(expected.options), steps: JSON.stringify(oldSteps), metadata: 'DO NOT CHANGE', ...clone(over) });
const map = rows => new Map(rows.map(r => [`${r.bankKey}#${r.questionNum}`, r]));

function temp(t) {
  const dir = mkdtempSync(join(tmpdir(), 'q360-regression-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return { dir, path: join(dir, 'receipt.json') };
}
function loadFixture(t, list) {
  const { dir } = temp(t);
  const path = join(dir, 'corrections.json');
  writeFileSync(path, JSON.stringify(list));
  return loadCorrections(path);
}

function fakeConn(input, faults = {}) {
  let rows = clone(input);
  let snapshot;
  let updateCount = 0;
  const calls = [];
  return {
    calls,
    get rows() { return clone(rows); },
    async beginTransaction() { calls.push({ op: 'begin' }); snapshot = clone(rows); },
    async rollback() {
      calls.push({ op: 'rollback' });
      if (faults.rollback) throw faults.rollback;
      rows = clone(snapshot);
    },
    async commit() {
      calls.push({ op: 'commit' });
      // Simulate the server committing successfully before its acknowledgement
      // is lost. A subsequent rollback cannot undo the committed transaction.
      snapshot = clone(rows);
      if (faults.commitAck) throw faults.commitAck;
    },
    async execute(sql, params) {
      calls.push({ op: sql.trim().split(/\s+/)[0], sql, params: clone(params) });
      if (/^SELECT/i.test(sql)) return [clone(rows.filter(r => r.bankKey === params[0] && r.questionNum === params[1]))];
      assert.match(sql, /^UPDATE questions SET /i);
      updateCount++;
      if (faults.updateAt === updateCount) throw faults.updateError;
      const fields = sql.slice(sql.indexOf(' SET ') + 5, sql.indexOf(' WHERE ')).split(',').map(s => s.trim().split(/\s*=\s*/)[0].replaceAll('`', ''));
      const target = rows.find(r => r.id === params.at(-1));
      if (!target) return [{ affectedRows: 0 }];
      fields.forEach((field, index) => { target[field] = params[index]; });
      return [{ affectedRows: 1 }];
    },
  };
}
const updates = conn => conn.calls.filter(c => c.op === 'UPDATE');
const count = (conn, op) => conn.calls.filter(c => c.op === op).length;
function recorder(fail) {
  const writes = [];
  const persist = (path, value) => {
    writes.push({ path, value: clone(value) });
    const failure = fail?.(path, value, writes.length);
    if (failure) throw failure;
  };
  return { writes, persist };
}
async function dryPlan(corrections, rows = [row()]) {
  return applyQuestionCorrections({ conn: fakeConn(rows), corrections, evidencePath: '/synthetic/dry.json', persist: () => {} });
}
async function caught(promise) {
  try { await promise; } catch (error) { return error; }
  assert.fail('Expected operation to reject');
}
// Receipt schema version 2 must carry a per-identity before/after hash pair.
// Its container name is intentionally not prescribed by this public contract.
function hashRecords(receipt) {
  if (receipt.before && receipt.after && !Array.isArray(receipt.before)) {
    return Object.keys(receipt.before).map(identity => ({
      identity, beforeHash: receipt.before[identity], afterHash: receipt.after[identity],
    }));
  }
  const found = [];
  function walk(value, key = '') {
    if (!value || typeof value !== 'object') return;
    if (typeof value.beforeHash === 'string' && typeof value.afterHash === 'string') found.push({ ...value, containerKey: key });
    for (const [k, v] of Object.entries(value)) walk(v, k);
  }
  walk(receipt);
  return found;
}
function identityOf(record) { return record.identity ?? record.key ?? (record.bankKey !== undefined ? `${record.bankKey}#${record.questionNum}` : record.containerKey); }

test('loadCorrections accepts guarded steps arrays and null', t => {
  assert.deepEqual(loadFixture(t, [stepCorrection()])[0].set.steps, newSteps);
  assert.equal(loadFixture(t, [correction({ expected: { ...expected, steps: null }, set: { steps: clone(newSteps) } })])[0].expected.steps, null);
  assert.equal(loadFixture(t, [correction({ expected: { ...expected, steps: clone(oldSteps) }, set: { steps: null } })])[0].set.steps, null);
  assert.deepEqual(loadFixture(t, [correction({ expected: { ...expected, steps: [] }, set: { steps: [] } })])[0].set.steps, []);
});

test('loadCorrections rejects a steps edit without an expected.steps guard', t => {
  assert.throws(() => loadFixture(t, [correction({ set: { steps: clone(newSteps) } })]), /expected.*steps|steps.*expected/i);
});

for (const invalid of [42, 'steps', {}, [{ l: 'Label' }], [{ c: 'Content' }], [{ l: 1, c: 'Content' }], [{ l: 'Label', c: false }]]) {
  test(`loadCorrections rejects malformed expected/set steps: ${JSON.stringify(invalid)}`, t => {
    assert.throws(() => loadFixture(t, [correction({ expected: { ...expected, steps: invalid } })]), /steps/i);
    assert.throws(() => loadFixture(t, [correction({ expected: { ...expected, steps: oldSteps }, set: { steps: invalid } })]), /steps/i);
  });
}

test('pure planner rejects stale guarded steps and ignores steps on unguarded key fixes', () => {
  assert.throws(() => planQuestionCorrections(map([row({ steps: JSON.stringify(newSteps) })]), [stepCorrection()]), /changed since review.*steps/i);
  assert.equal(planQuestionCorrections(map([row({ steps: 'unreviewed legacy raw text' })]), [correction()])[0].after.correctIndex, 1);
});

test('stale guarded steps stop every update in a multi-question apply', async () => {
  const c = stepCorrection();
  const second = correction({ questionNum: 11 });
  const before = [row(), row({ id: 2, questionNum: 11 })];
  const plan = await dryPlan([c, second], before);
  const stale = [row({ steps: JSON.stringify(newSteps) }), before[1]];
  const conn = fakeConn(stale);
  await assert.rejects(applyQuestionCorrections({ conn, corrections: [c, second], apply: true, expectedPlan: plan.plan, evidencePath: '/synthetic/stale.json', persist: () => {} }), /steps/i);
  assert.equal(updates(conn).length, 0);
  assert.deepEqual(conn.rows, stale);
});

test('changing proposed steps changes the digest and the old digest permits zero updates', async () => {
  const first = stepCorrection();
  const changed = clone(first);
  changed.set.steps[0].c += ' Different reviewed instruction.';
  const a = await dryPlan([first]);
  const b = await dryPlan([changed]);
  assert.notEqual(a.plan, b.plan);
  const conn = fakeConn([row()]);
  await assert.rejects(applyQuestionCorrections({ conn, corrections: [changed], apply: true, expectedPlan: a.plan, evidencePath: '/synthetic/digest.json', persist: () => {} }), /changed since the dry run|plan/i);
  assert.equal(updates(conn).length, 0);
});

test('guarded steps UPDATE serializes new steps; normal key fix SQL never assigns steps', async () => {
  const c = stepCorrection();
  const key = correction({ questionNum: 11 });
  const before = [row(), row({ id: 2, questionNum: 11, steps: 'opaque legacy steps' })];
  const plan = await dryPlan([c, key], before);
  const conn = fakeConn(before);
  const done = await applyQuestionCorrections({ conn, corrections: [c, key], apply: true, expectedPlan: plan.plan, evidencePath: '/synthetic/apply.json', persist: () => {} });
  assert.equal(done.mode, 'committed');
  assert.equal(done.evidenceStatus, 'persisted');
  assert.equal(updates(conn).length, 2);
  const stepUpdate = updates(conn).find(call => call.params.at(-1) === 1);
  const keyUpdate = updates(conn).find(call => call.params.at(-1) === 2);
  assert.match(stepUpdate.sql, /\bsteps\s*=\s*\?/i);
  assert.ok(stepUpdate.params.includes(JSON.stringify(newSteps)));
  assert.doesNotMatch(keyUpdate.sql, /\bsteps\s*=/i);
  assert.equal(conn.rows[0].steps, JSON.stringify(newSteps));
  assert.equal(conn.rows[1].steps, 'opaque legacy steps');
  assert.ok(conn.rows.every(r => r.metadata === 'DO NOT CHANGE'));
});

test('guard-only steps are selected and digest-guarded without being assigned in UPDATE', async () => {
  const c = correction({ expected: { ...expected, steps: clone(oldSteps) } });
  const a = await dryPlan([c]);
  const changed = correction({ expected: { ...expected, steps: clone(newSteps) } });
  const b = await dryPlan([changed], [row({ steps: JSON.stringify(newSteps) })]);
  assert.notEqual(a.plan, b.plan);
  const conn = fakeConn([row()]);
  await applyQuestionCorrections({ conn, corrections: [c], apply: true, expectedPlan: a.plan, evidencePath: '/synthetic/guard-only.json', persist: () => {} });
  assert.match(conn.calls.find(call => call.op === 'SELECT').sql, /\bsteps\b/i);
  assert.doesNotMatch(updates(conn)[0].sql, /\bsteps\s*=/i);
});

test('receipt v2 preserves raw preimages and identifies before/after hashes', async () => {
  const c = stepCorrection();
  const raw = row({ options: JSON.stringify(expected.options, null, 2), steps: JSON.stringify(oldSteps, null, 2) });
  const evidence = recorder();
  const plan = await dryPlan([c], [raw]);
  const done = await applyQuestionCorrections({ conn: fakeConn([raw]), corrections: [c], apply: true, expectedPlan: plan.plan, evidencePath: '/synthetic/hashes.json', persist: evidence.persist });
  assert.equal(done.schemaVersion, 2);
  const prepared = evidence.writes.find(w => Array.isArray(w.value.preimage));
  assert.ok(prepared, 'evidence includes raw preimages');
  assert.equal(prepared.value.preimage[0].options, raw.options);
  assert.equal(prepared.value.preimage[0].steps, raw.steps);
  assert.equal(prepared.value.preimage[0].id, raw.id);
  const hashes = hashRecords(done);
  assert.equal(hashes.length, 1, 'one before/after pair per corrected identity');
  assert.equal(identityOf(hashes[0]), 'synthetic-bank#10');
  assert.match(hashes[0].beforeHash, /^[a-f0-9]{64}$/);
  assert.match(hashes[0].afterHash, /^[a-f0-9]{64}$/);
  assert.notEqual(hashes[0].beforeHash, hashes[0].afterHash);
  const dryHashes = hashRecords(plan);
  assert.equal(dryHashes[0]?.beforeHash, hashes[0].beforeHash);
  assert.equal(dryHashes[0]?.afterHash, hashes[0].afterHash);
});

test('lost commit acknowledgement reports unknown outcome without rollback or retry', async () => {
  const c = correction();
  const plan = await dryPlan([c]);
  const cause = new Error('synthetic connection lost after server commit');
  const conn = fakeConn([row()], { commitAck: cause });
  const evidence = recorder();
  const error = await caught(applyQuestionCorrections({ conn, corrections: [c], apply: true, expectedPlan: plan.plan, evidencePath: '/synthetic/ack-loss.json', persist: evidence.persist }));
  assert.equal(error.code, 'QUESTIONS_COMMIT_OUTCOME_UNKNOWN');
  assert.equal(error.receipt?.mode, 'commit-outcome-unknown');
  assert.match(JSON.stringify(error.receipt), /unknown|verify|read.?back/i);
  assert.equal(count(conn, 'commit'), 1);
  assert.equal(count(conn, 'rollback'), 0);
  assert.equal(updates(conn).length, 1);
  assert.equal(conn.rows[0].correctIndex, 1, 'the simulated server committed');
  assert.ok(evidence.writes.some(w => w.value.mode === 'commit-outcome-unknown'));
});

test('acknowledged commit plus final receipt failure returns committed with an evidence error', async () => {
  const c = correction();
  const plan = await dryPlan([c]);
  const cause = new Error('synthetic final receipt disk failure');
  const conn = fakeConn([row()]);
  const evidence = recorder((_path, value) => value.mode === 'committed' ? cause : null);
  const done = await applyQuestionCorrections({ conn, corrections: [c], apply: true, expectedPlan: plan.plan, evidencePath: '/synthetic/post-commit.json', persist: evidence.persist });
  assert.equal(done.mode, 'committed');
  assert.equal(done.evidenceStatus, 'post-commit-write-failed');
  assert.match(JSON.stringify(done.evidenceError), /synthetic final receipt disk failure/);
  assert.equal(count(conn, 'rollback'), 0);
  assert.equal(count(conn, 'commit'), 1);
  assert.equal(conn.rows[0].correctIndex, 1);
});

test('preimage persistence failure performs zero UPDATE and preserves its error', async () => {
  const c = correction();
  const plan = await dryPlan([c]);
  const cause = new Error('synthetic preimage disk failure');
  const conn = fakeConn([row()]);
  const evidence = recorder((_path, _value, n) => n === 1 ? cause : null);
  const error = await caught(applyQuestionCorrections({ conn, corrections: [c], apply: true, expectedPlan: plan.plan, evidencePath: '/synthetic/preimage.json', persist: evidence.persist }));
  assert.equal(error, cause);
  assert.equal(updates(conn).length, 0);
  assert.equal(count(conn, 'commit'), 0);
  assert.equal(count(conn, 'rollback'), 1);
  assert.equal(conn.rows[0].correctIndex, 0);
});

test('second UPDATE failure rolls back first UPDATE and writes a separate failure receipt path', async t => {
  const { dir, path } = temp(t);
  const corrections = [correction(), correction({ questionNum: 11 })];
  const before = [row(), row({ id: 2, questionNum: 11 })];
  const plan = await dryPlan(corrections, before);
  const cause = new Error('synthetic second UPDATE failure');
  const conn = fakeConn(before, { updateAt: 2, updateError: cause });
  const error = await caught(applyQuestionCorrections({ conn, corrections, apply: true, expectedPlan: plan.plan, evidencePath: path }));
  assert.equal(error, cause);
  assert.deepEqual(conn.rows, before);
  assert.equal(count(conn, 'rollback'), 1);
  assert.equal(count(conn, 'commit'), 0);
  const failures = readdirSync(dir).filter(name => name !== 'receipt.json' && !name.includes('committed')).map(name => ({ name, value: JSON.parse(readFileSync(join(dir, name), 'utf8')) }));
  assert.equal(failures.length, 1, 'failure evidence has its own durable file');
  assert.match(JSON.stringify(failures[0].value), /synthetic second UPDATE failure/);
  assert.equal(failures[0].value.schemaVersion, 2);
  assert.notEqual(failures[0].value.mode, 'committed');
});

test('rollback failure preserves primary error and reports unknown rollback outcome', async () => {
  const c = correction();
  const plan = await dryPlan([c]);
  const primary = new Error('synthetic UPDATE rejected');
  const rollbackError = new Error('synthetic rollback connection failure');
  const conn = fakeConn([row()], { updateAt: 1, updateError: primary, rollback: rollbackError });
  const evidence = recorder();
  const error = await caught(applyQuestionCorrections({ conn, corrections: [c], apply: true, expectedPlan: plan.plan, evidencePath: '/synthetic/rollback.json', persist: evidence.persist }));
  assert.equal(error, primary);
  assert.equal(error.rollbackError, rollbackError);
  assert.ok(error.receipt, 'unknown outcome receipt is attached');
  assert.match(JSON.stringify(error.receipt), /unknown/i);
  assert.equal(count(conn, 'rollback'), 1);
  assert.equal(count(conn, 'commit'), 0);
  assert.ok(evidence.writes.some(w => /unknown/i.test(JSON.stringify(w.value))));
});

test('failure receipt persistence failure cannot replace the primary UPDATE error', async () => {
  const c = correction();
  const plan = await dryPlan([c]);
  const primary = new Error('synthetic UPDATE primary error');
  const disk = new Error('synthetic failure receipt write error');
  const conn = fakeConn([row()], { updateAt: 1, updateError: primary });
  const evidence = recorder((_path, _value, n) => n > 1 ? disk : null);
  const error = await caught(applyQuestionCorrections({ conn, corrections: [c], apply: true, expectedPlan: plan.plan, evidencePath: '/synthetic/failure-write.json', persist: evidence.persist }));
  assert.equal(error, primary);
  assert.equal(count(conn, 'rollback'), 1);
  assert.equal(count(conn, 'commit'), 0);
  assert.ok(evidence.writes.length > 1, 'failure evidence was attempted');
});

test('idempotent rerun is rejected without additional writes after a successful apply', async () => {
  const c = stepCorrection();
  const plan = await dryPlan([c]);
  const conn = fakeConn([row()]);
  const args = { conn, corrections: [c], apply: true, expectedPlan: plan.plan, persist: () => {} };
  await applyQuestionCorrections({ ...args, evidencePath: '/synthetic/first.json' });
  const after = conn.rows;
  const priorUpdates = updates(conn).length;
  await assert.rejects(applyQuestionCorrections({ ...args, evidencePath: '/synthetic/rerun.json' }), /changed since review/i);
  assert.equal(updates(conn).length, priorUpdates);
  assert.equal(count(conn, 'commit'), 1);
  assert.deepEqual(conn.rows, after);
});

test('authored correction 2449 guards and replaces steps consistently with hauled waste', () => {
  const path = fileURLToPath(new URL('../content/question-review-2026-12/corrections.json', import.meta.url));
  const c = loadCorrections(path).find(c => c.questionNum === 2449 && c.bankKey === 'class4-wastewater');
  assert.ok(c, 'authored correction 2449 exists');
  assert.ok(Object.hasOwn(c.expected, 'steps'), 'expected.steps guards the reviewed calculation');
  assert.ok(Array.isArray(c.expected.steps));
  assert.ok(Array.isArray(c.set.steps));
  assert.notDeepEqual(c.set.steps, c.expected.steps);
  const afterText = `${c.set.question} ${c.set.explanation} ${c.set.steps.map(s => `${s.l} ${s.c}`).join(' ')}`;
  assert.match(afterText, /hauled waste/i);
  assert.doesNotMatch(c.set.steps.map(s => `${s.l} ${s.c}`).join(' '), /recycle/i);
  assert.match(c.set.steps.map(s => s.c).join(' '), /23,?700(?:\.0)?/);
});

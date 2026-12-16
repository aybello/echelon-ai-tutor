import test from 'node:test';
import assert from 'node:assert/strict';
import { applyQuestionCorrections } from './apply-question-corrections.mjs';

const expected = { question: 'Synthetic question?', options: ['Yes', 'No'], correctIndex: 0, explanation: 'Synthetic explanation.' };
const row = { id: 8, bankKey: 'synthetic', questionNum: 1, ...expected, options: JSON.stringify(expected.options), steps: null };
const correction = { bankKey: 'synthetic', questionNum: 1, expected, set: { correctIndex: 1 } };
function connection(faults = {}) {
  const calls = [];
  return { calls, beginTransaction: async () => { calls.push('begin'); }, execute: async sql => { calls.push(sql.split(' ')[0]); return sql.startsWith('SELECT') ? [[row]] : [{ affectedRows: 1 }]; }, rollback: async () => { calls.push('rollback'); if (faults.rollback) throw faults.rollback; }, commit: async () => { calls.push('commit'); if (faults.commit) throw faults.commit; } };
}
async function dry(corrections, conn = connection()) {
  return applyQuestionCorrections({ conn, corrections, evidencePath: '/synthetic/dry.json', persist: () => {} });
}

test('reconciliation hashes use fixed field order, not the expected JSON property order', async () => {
  const reordered = { ...correction, expected: { explanation: expected.explanation, correctIndex: 0, options: expected.options, question: expected.question }, set: { correctIndex: 0 } };
  const done = await dry([reordered]);
  assert.equal(done.before['synthetic#1'], done.after['synthetic#1'], 'identical stored values must have identical before/after hashes');
});

test('direct apply rejects unguarded or malformed step edits before opening a transaction', async () => {
  for (const bad of [
    { ...correction, set: { steps: [{ l: 'Relationship', c: 'New' }] } },
    { ...correction, expected: { ...expected, steps: [] }, set: { steps: [{ l: 'Label', c: 1 }] } },
    { ...correction, set: { bankKey: 'another' } },
  ]) {
    const conn = connection();
    await assert.rejects(dry([bad], conn));
    assert.deepEqual(conn.calls, []);
  }
});

test('dry-run rollback failure is attempted once with no UPDATE or COMMIT', async () => {
  const conn = connection({ rollback: new Error('synthetic rollback acknowledgement lost') });
  await assert.rejects(dry([correction], conn), error => {
    assert.equal(error.receipt?.mode, 'rollback-outcome-unknown');
    assert.match(JSON.stringify(error.receipt), /do not retry/i);
    return true;
  });
  assert.equal(conn.calls.filter(x => x === 'rollback').length, 1);
  assert.ok(!conn.calls.includes('UPDATE'));
  assert.ok(!conn.calls.includes('commit'));
});

test('failed emergency receipt cannot mask an unknown COMMIT outcome or trigger rollback', async () => {
  const plan = await dry([correction]);
  const commit = new Error('synthetic lost COMMIT acknowledgement');
  const conn = connection({ commit });
  await assert.rejects(applyQuestionCorrections({
    conn, corrections: [correction], apply: true, expectedPlan: plan.plan, evidencePath: '/synthetic/apply.json',
    persist: path => { if (path.endsWith('.unknown.json')) throw new Error('synthetic emergency receipt failure'); },
  }), error => {
    assert.equal(error.code, 'QUESTIONS_COMMIT_OUTCOME_UNKNOWN');
    assert.equal(error.cause, commit);
    assert.equal(error.receipt?.mode, 'commit-outcome-unknown');
    assert.match(JSON.stringify(error.receipt?.evidenceError), /emergency receipt failure/);
    assert.match(error.receipt?.before?.['synthetic#1'] ?? '', /^[a-f0-9]{64}$/);
    assert.match(error.receipt?.after?.['synthetic#1'] ?? '', /^[a-f0-9]{64}$/);
    return true;
  });
  assert.equal(conn.calls.filter(x => x === 'commit').length, 1);
  assert.equal(conn.calls.filter(x => x === 'UPDATE').length, 1);
  assert.equal(conn.calls.filter(x => x === 'rollback').length, 0);
});

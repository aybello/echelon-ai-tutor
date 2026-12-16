import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { applyQuestionCorrections, loadCorrections, planQuestionCorrections } from './apply-question-corrections.mjs';

const expected = { question: 'Why dechlorinate effluent?', options: ['It is too warm', 'Residual chlorine harms aquatic life', 'It smells', 'It is cheaper'], correctIndex: 0, explanation: 'Residual chlorine harms fish.' };
const fix = { bankKey: 'class2-wastewater', questionNum: 2313, expected, set: { correctIndex: 1 }, reason: 'key' };
const row = (over = {}) => ({ id: 7, bankKey: 'class2-wastewater', questionNum: 2313, question: expected.question, options: JSON.stringify(expected.options), correctIndex: 0, explanation: expected.explanation, ...over });

test('plans only when the live question still matches what was reviewed', () => {
  const live = new Map([['class2-wastewater#2313', row()]]);
  assert.equal(planQuestionCorrections(live, [fix])[0].after.correctIndex, 1);
  assert.throws(() => planQuestionCorrections(new Map([['class2-wastewater#2313', row({ correctIndex: 2 })]]), [fix]), /changed since review \(correctIndex\)/);
  assert.throws(() => planQuestionCorrections(new Map(), [fix]), /not found/);
});

test('rejects malformed corrections', () => {
  const dir = mkdtempSync(join(tmpdir(), 'q-fix-'));
  const file = join(dir, 'c.json');
  writeFileSync(file, JSON.stringify([{ ...fix, set: { correctIndex: 9 } }]));
  assert.throws(() => loadCorrections(file), /out of range/);
  writeFileSync(file, JSON.stringify([fix, fix]));
  assert.throws(() => loadCorrections(file), /Duplicate correction/);
  writeFileSync(file, JSON.stringify([{ ...fix, set: { difficulty: 'hard' } }]));
  assert.throws(() => loadCorrections(file), /Invalid fields/);
});

function fakeConn(rows) {
  const calls = [];
  return { calls, beginTransaction: async () => calls.push('begin'), rollback: async () => calls.push('rollback'), commit: async () => calls.push('commit'),
    execute: async (sql, params) => { calls.push(sql.split(' ')[0]); if (sql.startsWith('SELECT')) return [rows.filter(r => r.bankKey === params[0] && r.questionNum === params[1])]; return [{ affectedRows: 1 }]; } };
}

test('dry run writes nothing; apply needs the plan and updates once', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'q-fix-'));
  const dry = fakeConn([row()]);
  const r = await applyQuestionCorrections({ conn: dry, corrections: [fix], evidencePath: join(dir, 'dry.json') });
  assert.equal(r.mode, 'dry-run'); assert.ok(!dry.calls.includes('UPDATE'));
  const bad = fakeConn([row()]);
  await assert.rejects(applyQuestionCorrections({ conn: bad, corrections: [fix], apply: true, expectedPlan: 'f'.repeat(64), evidencePath: join(dir, 'bad.json') }), /changed since the dry run/);
  assert.ok(!bad.calls.includes('UPDATE'));
  const ok = fakeConn([row()]);
  const done = await applyQuestionCorrections({ conn: ok, corrections: [fix], apply: true, expectedPlan: r.plan, evidencePath: join(dir, 'ok.json') });
  assert.equal(done.mode, 'committed'); assert.equal(ok.calls.filter(c => c === 'UPDATE').length, 1); assert.ok(existsSync(join(dir, 'ok.json.committed.json')));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import mysql from 'mysql2/promise';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { applyQuestionCorrections, loadCorrections, planQuestionCorrections } from './apply-question-corrections.mjs';

// This test never uses DATABASE_URL or the application connection resolver.
// Supplying an unsafe explicit test URL is a hard failure, never a skip.
function validatedOptions(raw) {
  const url = new URL(raw);
  assert.equal(url.protocol, 'mysql:', 'Test URL must use mysql:');
  assert.ok(['127.0.0.1', 'localhost'].includes(url.hostname), 'Test URL host must be exactly 127.0.0.1 or localhost');
  const database = decodeURIComponent(url.pathname.slice(1));
  assert.match(database, /^q360_test_[A-Za-z0-9_]+$/, 'Test database must start with q360_test_ and contain only safe identifiers');
  assert.equal(url.search, '', 'Test URL query options are forbidden (no alternate socket or host)');
  assert.equal(url.hash, '', 'Test URL fragments are forbidden');
  assert.ok(url.username, 'Test URL must identify a dedicated local account');
  const port = Number(url.port || 3306);
  assert.ok(Number.isInteger(port) && port >= 1 && port <= 65535, 'Invalid local MySQL port');
  return {
    host: '127.0.0.1', port, database,
    user: decodeURIComponent(url.username), password: decodeURIComponent(url.password),
    charset: 'utf8mb4', timezone: 'Z', connectTimeout: 5000,
  };
}
const rawTestUrl = process.env.QUESTION_CORRECTIONS_TEST_DATABASE_URL;
const options = rawTestUrl === undefined ? undefined : validatedOptions(rawTestUrl);
const clone = value => structuredClone(value);
const expected = { question: 'Synthetic raw plus external flow question.', options: ['12 units', '14 units', '16 units'], correctIndex: 0, explanation: 'Synthetic old explanation.' };
const oldSteps = [{ l: 'Boundary', c: 'Raw plus internal recycle.' }, { l: 'Result', c: '12 units' }];
const newSteps = [{ l: 'Boundary', c: 'Raw plus hauled waste.' }, { l: 'Result', c: '12 units' }];
const correction = () => ({ bankKey: 'synthetic-bank', questionNum: 10, expected: { ...clone(expected), steps: clone(oldSteps) }, set: { question: 'Synthetic raw plus hauled waste question.', correctIndex: 1, explanation: 'Synthetic external hauled-waste explanation.', steps: clone(newSteps) } });
const keyCorrection = () => ({ bankKey: 'synthetic-bank', questionNum: 11, expected: clone(expected), set: { correctIndex: 1 } });
const recordWrites = (fail = () => false) => {
  const writes = [];
  return { writes, persist(path, value) { writes.push({ path, value: clone(value) }); const error = fail(path, value); if (error) throw error; } };
};
async function caught(promise) { try { await promise; } catch (error) { return error; } assert.fail('Expected rejection'); }

// Validation coverage executes even when the database integration suite skips.
test('MySQL test gate rejects nonlocal hosts, non-test schemas, and URL option bypasses', () => {
  for (const unsafe of [
    'mysql://test:password@production.example/q360_test_fixture',
    'mysql://test:password@127.0.0.2/q360_test_fixture',
    'mysql://test:password@[::1]/q360_test_fixture',
    'mysql://test:password@127.0.0.1/production',
    'mysql://test:password@localhost/q360_test_fixture?socketPath=/tmp/mysql.sock',
    'mysql://test:password@localhost/q360_test_fixture?host=production.example',
    'mysql://test:password@localhost/q360_test_fixture%2Fother',
  ]) assert.throws(() => validatedOptions(unsafe));
  assert.equal(validatedOptions('mysql://test:password@localhost/q360_test_fixture').host, '127.0.0.1');
});

test('explicit local MySQL correction transactions', { skip: options ? false : 'QUESTION_CORRECTIONS_TEST_DATABASE_URL is not set' }, async t => {
  const conn = await mysql.createConnection(options);
  let ownsTable = false;
  t.after(async () => {
    try { if (ownsTable) await conn.query('DROP TABLE questions'); }
    finally { await conn.end(); }
  });
  // Never adopt, erase, or drop a preexisting table, even in an allowed schema.
  const [existing] = await conn.query("SHOW TABLES LIKE 'questions'");
  assert.equal(existing.length, 0, 'Refusing to modify preexisting questions table; use a clean dedicated test schema');
  await conn.query(`CREATE TABLE questions (
    id INT NOT NULL PRIMARY KEY,
    bankKey VARCHAR(100) NOT NULL,
    questionNum INT NOT NULL,
    question TEXT NOT NULL,
    options TEXT NOT NULL,
    correctIndex INT NOT NULL,
    explanation TEXT NOT NULL,
    steps TEXT NULL,
    metadata TEXT NULL,
    UNIQUE KEY bank_question (bankKey, questionNum)
  ) ENGINE=InnoDB`);
  ownsTable = true;
  const dir = mkdtempSync(join(tmpdir(), 'q360-mysql-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const fixtureFile = join(dir, 'synthetic-corrections.json');
  function loadedCorrections(list = [correction()]) {
    writeFileSync(fixtureFile, JSON.stringify(list));
    return loadCorrections(fixtureFile);
  }
  async function fixture() {
    await conn.query('DELETE FROM questions');
    const rows = [
      [1, 'synthetic-bank', 10, expected.question, JSON.stringify(expected.options), expected.correctIndex, expected.explanation, JSON.stringify(oldSteps), 'target metadata sentinel'],
      [2, 'synthetic-bank', 11, expected.question, JSON.stringify(expected.options), expected.correctIndex, expected.explanation, 'opaque unguarded legacy steps', 'key metadata sentinel'],
      [3, 'unrelated-bank', 999, 'Unrelated sentinel question', '["Sentinel A","Sentinel B"]', 1, 'Unrelated sentinel explanation', '[{"l":"Sentinel","c":"Keep me"}]', 'unrelated metadata sentinel'],
    ];
    for (const values of rows) await conn.execute('INSERT INTO questions (id, bankKey, questionNum, question, options, correctIndex, explanation, steps, metadata) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', values);
    return readback();
  }
  async function readback() {
    // A separate connection proves that results are actually committed, rather
    // than merely visible inside the writer transaction.
    const reader = await mysql.createConnection(options);
    try { const [rows] = await reader.query('SELECT * FROM questions ORDER BY id'); return rows; }
    finally { await reader.end(); }
  }
  async function plan(corrections) {
    return applyQuestionCorrections({ conn, corrections, evidencePath: join(dir, 'dry.json'), persist: () => {} });
  }
  function wrapper({ updateFailure = false, ackLoss = false } = {}) {
    const calls = { updates: 0, commits: 0, rollbacks: 0 };
    const ackError = new Error('synthetic acknowledgement lost after real MySQL commit');
    return {
      calls, ackError,
      beginTransaction: () => conn.beginTransaction(),
      async rollback() { calls.rollbacks++; return conn.rollback(); },
      async commit() { calls.commits++; await conn.commit(); if (ackLoss) throw ackError; },
      async execute(sql, params) {
        if (/^UPDATE/i.test(sql)) {
          calls.updates++;
          if (updateFailure && calls.updates === 2) {
            // Execute real invalid SQL on the second UPDATE so InnoDB rollback,
            // not a fake connection, restores the first successful UPDATE.
            return conn.execute(sql.replace(/question\s*=\s*\?/i, 'q360_deliberately_missing_column = ?'), params);
          }
        }
        return conn.execute(sql, params);
      },
    };
  }

  await t.test('dry run leaves every real row unchanged and plans guarded steps', async () => {
    const before = await fixture();
    const corrections = loadedCorrections();
    const planned = planQuestionCorrections(new Map(before.map(r => [`${r.bankKey}#${r.questionNum}`, r])), corrections);
    assert.deepEqual(planned[0].after.steps, newSteps);
    const wrapped = wrapper();
    const receipt = await applyQuestionCorrections({ conn: wrapped, corrections, evidencePath: join(dir, 'dry-no-write.json'), persist: () => {} });
    assert.equal(receipt.mode, 'dry-run');
    assert.equal(wrapped.calls.updates, 0);
    assert.equal(wrapped.calls.commits, 0);
    assert.deepEqual(await readback(), before);
  });

  await t.test('real commit changes target steps and core fields, not metadata or unrelated rows', async () => {
    const before = await fixture();
    const corrections = loadedCorrections([correction(), keyCorrection()]);
    const dry = await plan(corrections);
    const done = await applyQuestionCorrections({ conn, corrections, apply: true, expectedPlan: dry.plan, evidencePath: join(dir, 'commit.json'), persist: () => {} });
    assert.equal(done.mode, 'committed');
    assert.equal(done.evidenceStatus, 'persisted');
    const after = await readback();
    assert.equal(after[0].question, corrections[0].set.question);
    assert.equal(after[0].correctIndex, 1);
    assert.equal(after[0].explanation, corrections[0].set.explanation);
    assert.equal(after[0].steps, JSON.stringify(newSteps));
    assert.equal(after[0].options, before[0].options);
    assert.equal(after[0].metadata, before[0].metadata);
    assert.deepEqual(after[1], { ...before[1], correctIndex: 1 });
    assert.deepEqual(after[2], before[2]);
  });

  await t.test('real second UPDATE SQL failure rolls back the complete transaction', async () => {
    const before = await fixture();
    // Unguarded key fixes let this rollback test reach UPDATE on the old writer.
    const corrections = loadedCorrections([{ ...keyCorrection(), questionNum: 10 }, keyCorrection()]);
    const dry = await plan(corrections);
    const wrapped = wrapper({ updateFailure: true });
    const error = await caught(applyQuestionCorrections({ conn: wrapped, corrections, apply: true, expectedPlan: dry.plan, evidencePath: join(dir, 'rollback.json'), persist: () => {} }));
    assert.equal(error.code, 'ER_BAD_FIELD_ERROR');
    assert.equal(wrapped.calls.updates, 2);
    assert.equal(wrapped.calls.rollbacks, 1);
    assert.equal(wrapped.calls.commits, 0);
    assert.deepEqual(await readback(), before);
  });

  await t.test('real committed readback survives wrapped lost acknowledgement without rollback', async () => {
    const before = await fixture();
    const corrections = loadedCorrections([{ ...keyCorrection(), questionNum: 10 }]);
    const dry = await plan(corrections);
    const wrapped = wrapper({ ackLoss: true });
    const evidence = recordWrites();
    const error = await caught(applyQuestionCorrections({ conn: wrapped, corrections, apply: true, expectedPlan: dry.plan, evidencePath: join(dir, 'ack-loss.json'), persist: evidence.persist }));
    assert.equal(error.code, 'QUESTIONS_COMMIT_OUTCOME_UNKNOWN');
    assert.equal(error.receipt?.mode, 'commit-outcome-unknown');
    assert.equal(wrapped.calls.commits, 1);
    assert.equal(wrapped.calls.rollbacks, 0);
    assert.equal(wrapped.calls.updates, 1);
    assert.deepEqual(await readback(), [{ ...before[0], correctIndex: 1 }, before[1], before[2]]);
    assert.ok(evidence.writes.some(w => w.value.mode === 'commit-outcome-unknown'));
  });

  await t.test('final receipt write failure returns committed and real readback proves the change', async () => {
    const before = await fixture();
    const corrections = loadedCorrections([{ ...keyCorrection(), questionNum: 10 }]);
    const dry = await plan(corrections);
    const disk = new Error('synthetic post-commit receipt persistence failure');
    const evidence = recordWrites((_path, value) => value.mode === 'committed' ? disk : false);
    const wrapped = wrapper();
    const done = await applyQuestionCorrections({ conn: wrapped, corrections, apply: true, expectedPlan: dry.plan, evidencePath: join(dir, 'post-commit.json'), persist: evidence.persist });
    assert.equal(done.mode, 'committed');
    assert.equal(done.evidenceStatus, 'post-commit-write-failed');
    assert.match(JSON.stringify(done.evidenceError), /synthetic post-commit receipt persistence failure/);
    assert.equal(wrapped.calls.rollbacks, 0);
    assert.equal(wrapped.calls.commits, 1);
    assert.deepEqual(await readback(), [{ ...before[0], correctIndex: 1 }, before[1], before[2]]);
  });

  await t.test('stale guarded steps on one row block every real write', async () => {
    await fixture();
    const corrections = loadedCorrections([correction(), keyCorrection()]);
    const dry = await plan(corrections);
    await conn.execute('UPDATE questions SET steps = ? WHERE id = 1', [JSON.stringify([{ l: 'Later review', c: 'Do not overwrite' }])]);
    const beforeApply = await readback();
    const wrapped = wrapper();
    await assert.rejects(applyQuestionCorrections({ conn: wrapped, corrections, apply: true, expectedPlan: dry.plan, evidencePath: join(dir, 'stale.json'), persist: () => {} }), /steps/i);
    assert.equal(wrapped.calls.updates, 0);
    assert.equal(wrapped.calls.commits, 0);
    assert.deepEqual(await readback(), beforeApply);
  });

  await t.test('real successful apply rejects an idempotent rerun without additional writes', async () => {
    await fixture();
    const corrections = loadedCorrections();
    const dry = await plan(corrections);
    const wrapped = wrapper();
    const args = { conn: wrapped, corrections, apply: true, expectedPlan: dry.plan, persist: () => {} };
    await applyQuestionCorrections({ ...args, evidencePath: join(dir, 'first.json') });
    const after = await readback();
    await assert.rejects(applyQuestionCorrections({ ...args, evidencePath: join(dir, 'second.json') }), /changed since review/i);
    assert.equal(wrapped.calls.updates, 1);
    assert.equal(wrapped.calls.commits, 1);
    assert.deepEqual(await readback(), after);
  });
});

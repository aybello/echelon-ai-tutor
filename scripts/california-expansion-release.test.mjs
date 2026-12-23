import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadPackage, plan, publish } from './california-expansion-release.mjs';
import { COLUMNS, mapRow } from './lib/pennsylvaniaRelease.mjs';

const pkg = loadPackage();
const liveRows = key => {
  const { count } = JSON.parse(readFileSync(new URL(`../content/us-banks/${key}/config.json`, import.meta.url)));
  return JSON.parse(readFileSync(new URL(`../content/us-banks/${key}/questions/bank-${count}.json`, import.meta.url)));
};
let id = 0;
const state = () => ({
  questions: pkg.banks.flatMap(bank => liveRows(bank.key).map(row => ({ id: ++id, ...mapRow(row), reviewStatus: 'approved' }))),
  meta: pkg.banks.map(bank => ({ bankKey: bank.key, modules: JSON.stringify([...new Set(liveRows(bank.key).map(row => row.module))]), totalQuestions: bank.live, contentVersion: 1 })),
  receipts: [],
});

test('the package brings the four California banks to 500', () => {
  assert.equal(pkg.banks.length, 4);
  assert.equal(pkg.total, 925);
  assert.ok(pkg.banks.every(bank => bank.total === 500 && bank.rows.length === bank.added));
});
test('the reviewed live banks are ready', () => assert.deepEqual(plan(pkg, state()).problems, []));
test('unexpected live content blocks the release', () => {
  const missing = state(); missing.questions.pop();
  assert.match(plan(pkg, missing).problems.join(), /expected 295 live questions, found 294/);
  const repeat = state(); repeat.questions[0].question = pkg.banks[0].rows[0].question;
  assert.match(plan(pkg, repeat).problems.join(), /already live/);
  const partial = state(); partial.receipts = [{}];
  assert.equal(plan(pkg, partial).state, 'blocked');
  const module = state(); module.meta[0].modules = '["Other"]';
  assert.match(plan(pkg, module).problems.join(), /not in the live bank/);
});

// Opt-in: a disposable local database only, reached by socket. Never a service address.
const socketPath = process.env.CALIFORNIA_TEST_DB_SOCKET;
test('publishes once, leaves existing rows alone and rolls back on failure', { skip: !socketPath && 'set CALIFORNIA_TEST_DB_SOCKET for a disposable local database' }, async () => {
  const { default: mysql } = await import('mysql2/promise');
  const name = `california_release_${process.pid}`, admin = await mysql.createConnection({ socketPath, user: 'root' });
  await admin.query(`CREATE DATABASE ${name} CHARACTER SET utf8mb4`);
  const db = await mysql.createConnection({ socketPath, user: 'root', database: name, timezone: 'Z' });
  try {
    await db.query("CREATE TABLE questions (id INT AUTO_INCREMENT PRIMARY KEY, bankKey VARCHAR(64) NOT NULL, questionNum INT NOT NULL, module VARCHAR(128) NOT NULL, difficulty VARCHAR(16), question TEXT NOT NULL, options TEXT NOT NULL, correctIndex INT NOT NULL, explanation TEXT NOT NULL, steps TEXT, tip TEXT, isCalc ENUM('yes','no') NOT NULL DEFAULT 'no', topic VARCHAR(128), cognitiveLevel ENUM('recall','application'), sourceTitle VARCHAR(255), sourceReference VARCHAR(512), sourceUrl VARCHAR(1024), blueprintObjective VARCHAR(255), reviewStatus ENUM('unreviewed','in_review','approved','rejected') NOT NULL DEFAULT 'unreviewed', reviewedBy VARCHAR(320), reviewedAt TIMESTAMP NULL, UNIQUE KEY (bankKey, questionNum))");
    await db.query('CREATE TABLE question_bank_meta (id INT AUTO_INCREMENT PRIMARY KEY, bankKey VARCHAR(64) NOT NULL UNIQUE, modules TEXT NOT NULL, moduleTargets TEXT, formulaLinks TEXT, totalQuestions INT NOT NULL, contentVersion INT NOT NULL DEFAULT 1, blueprintVersion INT NOT NULL DEFAULT 1, minCalcPerMock INT, recallTargetPct INT)');
    await db.query('CREATE TABLE question_content_snapshots (id INT AUTO_INCREMENT PRIMARY KEY, releaseKey VARCHAR(128) NOT NULL, bankKey VARCHAR(64) NOT NULL, questionId INT NOT NULL, questionNum INT NOT NULL, sourceContentVersion INT NOT NULL, contentHash VARCHAR(64) NOT NULL, payload MEDIUMTEXT NOT NULL, capturedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE KEY (releaseKey, questionId))');
    const seed = state();
    const add = rows => db.query(`INSERT INTO questions (${COLUMNS.join(',')},reviewStatus,reviewedBy,reviewedAt) VALUES ?`, [rows.map(row => [...COLUMNS.map(c => row[c]), 'approved', 'earlier', new Date('2026-12-12T00:00:00Z')])]);
    for (const bank of pkg.banks) await add(seed.questions.filter(row => row.bankKey === bank.key));
    await add([{ ...seed.questions[0], bankKey: 'other-bank' }]);
    for (const row of seed.meta) await db.query('INSERT INTO question_bank_meta (bankKey,modules,totalQuestions) VALUES (?,?,?)', [row.bankKey, row.modules, row.totalQuestions]);
    const existing = async () => JSON.stringify((await db.query("SELECT * FROM questions WHERE reviewedBy = 'earlier' ORDER BY id"))[0]);
    const count = async table => Number((await db.query(`SELECT COUNT(*) AS n FROM ${table}`))[0][0].n);
    const before = await existing(), start = await count('questions');

    // Fail on the last bank: nothing may remain.
    const execute = db.execute.bind(db); let updates = 0;
    db.execute = (sql, values) => { if (sql.startsWith('UPDATE question_bank_meta') && ++updates === 4) throw new Error('synthetic failure'); return execute(sql, values); };
    await assert.rejects(publish(db, pkg), /synthetic failure/);
    db.execute = execute;
    assert.equal(await count('questions'), start);
    assert.equal(await count('question_content_snapshots'), 0);

    const result = await publish(db, pkg);
    assert.equal(result.state, 'published');
    assert.equal(result.inserted, 925);
    assert.equal(await count('questions'), start + 925);
    assert.equal(await count('question_content_snapshots'), 925);
    assert.equal(await existing(), before);
    const [totals] = await db.query('SELECT totalQuestions, contentVersion FROM question_bank_meta');
    assert.ok(totals.every(row => row.totalQuestions === 500 && row.contentVersion === 2));
    assert.deepEqual((await publish(db, pkg)).state, 'already-published');
    assert.equal(await count('questions'), start + 925);
  } finally { await db.end(); await admin.query(`DROP DATABASE ${name}`); await admin.end(); }
});

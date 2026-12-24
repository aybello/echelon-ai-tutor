import test from 'node:test';
import assert from 'node:assert/strict';
import { loadPackage, plan, publish } from './california-grades-release.mjs';

const pkg = loadPackage();
const empty = () => ({ questions: [], meta: [], notes: [], receipts: [] });
const published = () => {
  let id = 0;
  const questions = pkg.banks.flatMap(bank => bank.rows.map(row => ({ id: ++id, ...row, reviewStatus: 'approved' })));
  return {
    questions,
    meta: pkg.banks.map(bank => ({ bankKey: bank.key, modules: JSON.stringify(bank.modules), moduleTargets: JSON.stringify(bank.moduleTargets), totalQuestions: bank.count })),
    notes: pkg.banks.map(bank => ({ bankKey: bank.key, overviewsJson: bank.notes })),
    receipts: questions.map(row => ({ questionId: row.id })),
  };
};

test('the package holds 14 California banks of 500 questions with notes for every topic', () => {
  assert.equal(pkg.banks.length, 14);
  assert.equal(pkg.total, 7000);
  for (const bank of pkg.banks) assert.deepEqual(Object.keys(JSON.parse(bank.notes)).sort(), [...bank.modules].sort());
});
test('mock exams use the official question totals', () => {
  const total = key => Object.values(pkg.banks.find(bank => bank.key === key).moduleTargets).reduce((a, b) => a + b, 0);
  assert.equal(total('ca-wastewater-treatment-i'), 80);
  assert.equal(total('ca-wastewater-treatment-iv'), 64);
  assert.equal(total('ca-wastewater-treatment-v'), 70);
  assert.equal(total('ca-wastewater-collection-csm4'), 85);
  assert.equal(pkg.banks.find(bank => bank.key === 'ca-water-treatment-t3').moduleTargets['Water treatment processes'], 35);
});
test('only an empty target is ready, and only an exact copy counts as published', () => {
  assert.equal(plan(pkg, empty()).state, 'ready');
  assert.deepEqual(plan(pkg, published()), { ...plan(pkg, published()), state: 'already-published', problems: [] });
  const partial = published(); partial.questions.pop();
  assert.match(plan(pkg, partial).problems.join(), /expected 500 questions, found 499/);
  const edited = published(); edited.questions[0].question += ' ';
  assert.match(plan(pkg, edited).problems.join(), /stored question differs/);
  const notes = published(); notes.notes.pop();
  assert.match(plan(pkg, notes).problems.join(), /study notes are missing/);
  assert.equal(plan(pkg, { ...empty(), meta: published().meta }).state, 'blocked');
});

// Opt-in: a disposable local database only, reached by socket. Never a service address.
const socketPath = process.env.CALIFORNIA_TEST_DB_SOCKET;
test('publishes once, leaves other banks alone and rolls back on failure', { skip: !socketPath && 'set CALIFORNIA_TEST_DB_SOCKET for a disposable local database' }, async () => {
  const { default: mysql } = await import('mysql2/promise');
  const login = { socketPath, user: 'root', password: process.env.CALIFORNIA_TEST_DB_PASSWORD };
  const name = `california_grades_${process.pid}`, admin = await mysql.createConnection(login);
  await admin.query(`CREATE DATABASE ${name} CHARACTER SET utf8mb4`);
  const db = await mysql.createConnection({ ...login, database: name, timezone: 'Z' });
  try {
    await db.query("CREATE TABLE questions (id INT AUTO_INCREMENT PRIMARY KEY, bankKey VARCHAR(64) NOT NULL, questionNum INT NOT NULL, module VARCHAR(128) NOT NULL, difficulty VARCHAR(16), question TEXT NOT NULL, options TEXT NOT NULL, correctIndex INT NOT NULL, explanation TEXT NOT NULL, steps TEXT, tip TEXT, isCalc ENUM('yes','no') NOT NULL DEFAULT 'no', topic VARCHAR(128), cognitiveLevel ENUM('recall','application'), sourceTitle VARCHAR(255), sourceReference VARCHAR(512), sourceUrl VARCHAR(1024), blueprintObjective VARCHAR(255), reviewStatus ENUM('unreviewed','in_review','approved','rejected') NOT NULL DEFAULT 'unreviewed', reviewedBy VARCHAR(320), reviewedAt TIMESTAMP NULL, UNIQUE KEY (bankKey, questionNum)) ENGINE=InnoDB");
    await db.query('CREATE TABLE question_bank_meta (id INT AUTO_INCREMENT PRIMARY KEY, bankKey VARCHAR(64) NOT NULL UNIQUE, modules TEXT NOT NULL, moduleTargets TEXT, formulaLinks TEXT, totalQuestions INT NOT NULL, contentVersion INT NOT NULL DEFAULT 1, blueprintVersion INT NOT NULL DEFAULT 1, minCalcPerMock INT, recallTargetPct INT) ENGINE=InnoDB');
    await db.query('CREATE TABLE module_overviews (id INT AUTO_INCREMENT PRIMARY KEY, bankKey VARCHAR(64) NOT NULL UNIQUE, overviewsJson TEXT NOT NULL) ENGINE=InnoDB');
    await db.query('CREATE TABLE question_content_snapshots (id INT AUTO_INCREMENT PRIMARY KEY, releaseKey VARCHAR(128) NOT NULL, bankKey VARCHAR(64) NOT NULL, questionId INT NOT NULL, questionNum INT NOT NULL, sourceContentVersion INT NOT NULL, contentHash VARCHAR(64) NOT NULL, payload MEDIUMTEXT NOT NULL, UNIQUE KEY (releaseKey, questionId)) ENGINE=InnoDB');
    await db.query("INSERT INTO questions (bankKey,questionNum,module,question,options,correctIndex,explanation,reviewStatus) VALUES ('other-bank',1,'m','q','[]',0,'e','approved')");
    await db.query("INSERT INTO question_bank_meta (bankKey,modules,totalQuestions) VALUES ('other-bank','[]',1)");
    const count = async table => Number((await db.query(`SELECT COUNT(*) AS n FROM ${table}`))[0][0].n);

    // Fail on the last bank: nothing may remain.
    const execute = db.execute.bind(db); let notes = 0;
    db.execute = (sql, values) => { if (sql.startsWith('INSERT INTO module_overviews') && ++notes === 14) throw new Error('synthetic failure'); return execute(sql, values); };
    await assert.rejects(publish(db, pkg), /synthetic failure/);
    db.execute = execute;
    assert.deepEqual([await count('questions'), await count('question_bank_meta'), await count('module_overviews'), await count('question_content_snapshots')], [1, 1, 0, 0]);

    const result = await publish(db, pkg);
    assert.equal(result.state, 'published');
    assert.deepEqual([await count('questions'), await count('question_bank_meta'), await count('module_overviews'), await count('question_content_snapshots')], [7001, 15, 14, 7000]);
    assert.equal((await publish(db, pkg)).state, 'already-published');
    assert.equal(await count('questions'), 7001);
    await db.query("DELETE FROM module_overviews WHERE bankKey = 'ca-water-treatment-t2'");
    await assert.rejects(publish(db, pkg), /study notes are missing/);
  } finally { await db.end(); await admin.query(`DROP DATABASE ${name}`); await admin.end(); }
});

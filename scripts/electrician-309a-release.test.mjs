import { testInReleaseDatabase } from './lib/releaseTestDatabase.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tsImport } from 'tsx/esm/api';
import { change, checkContent, checkRows, loadPackage, plan, readRecord, status, BANK, PRIVATE_KEY, RELEASE_KEY } from './electrician-309a-release.mjs';

// The real package is private and CI never has it. Everything here uses synthetic files of the same shape and size.
const { syntheticPackage } = await tsImport('../server/electrician309a.fixture.ts', import.meta.url);
const { files, record } = syntheticPackage();
/** Write a package folder, let the test change it, and remove it afterwards. */
function inFolder(run) {
  const folder = mkdtempSync(join(tmpdir(), '309a-package-'));
  try {
    for (const [name, text] of Object.entries({ ...files, 'release.json': JSON.stringify(record) })) writeFileSync(join(folder, name), text);
    return run(folder);
  } finally { rmSync(folder, { recursive: true, force: true }); }
}
const pkg = inFolder(folder => loadPackage({ folder, record }));
const PRIVATE_COUNT = record.mock.count + record.cards.count;
const stored = status => {
  const questions = pkg.rows.map((row, i) => ({ id: i + 1, ...row, reviewStatus: status }));
  return { questions, meta: [{ modules: JSON.stringify(pkg.modules), moduleTargets: JSON.stringify(pkg.moduleTargets), totalQuestions: 500 }], receipts: questions.map(row => ({ questionId: row.id })), privateRows: pkg.privateRows.map(row => ({ ...row, questionId: row.questionNum })) };
};
const nothing = { questions: [], meta: [], receipts: [], privateRows: [] };

test('the package holds practice 1001 to 1500, the mock pool, the cards and the official topic mix', () => {
  assert.equal(pkg.rows.length, 500);
  assert.deepEqual([pkg.rows[0].questionNum, pkg.rows.at(-1).questionNum], [1001, 1500]);
  assert.deepEqual(Object.values(pkg.moduleTargets), [11, 28, 30, 21, 10]);
  const numbers = bankKey => pkg.privateRows.filter(row => row.bankKey === bankKey).map(row => row.questionNum);
  assert.deepEqual([numbers('electrician-309a-mock').length, numbers('electrician-309a-mock')[0], numbers('electrician-309a-mock').at(-1)], [300, 90001, 90300]);
  assert.deepEqual(numbers('electrician-309a-cards'), Array.from({ length: record.cards.count }, (_, i) => i + 1));
});
test('a missing package stops every mode except hide with a plain message and no output that looks like a pass', () => {
  const absent = join(tmpdir(), '309a-package-that-does-not-exist');
  const script = mode => spawnSync(process.execPath, [fileURLToPath(new URL('./electrician-309a-release.mjs', import.meta.url)), `--mode=${mode}`, `--package=${absent}`], { encoding: 'utf8' });
  for (const mode of ['dry-run', 'preflight', 'stage', 'publish', 'verify']) {
    const run = script(mode);
    assert.equal(run.status, 1);
    assert.equal(run.stdout, '');
    assert.match(run.stderr, /Ask the owner for the 309A package/);
  }
  // The emergency switch gets past the package and stops only because this test has no database.
  assert.match(script('hide').stderr, /DATABASE_URL is required/);
});
test('a package is accepted only when it is exactly the one in the committed record', () => {
  const load = () => inFolder(folder => loadPackage({ folder, record }));
  assert.doesNotThrow(load);
  // The synthetic package does not belong to this commit, so the real record refuses it.
  assert.throws(() => inFolder(folder => loadPackage({ folder, record: readRecord() })), /belongs to a different version/);
  assert.throws(() => inFolder(folder => loadPackage({ folder, record: { ...record, moduleTargets: { ...record.moduleTargets, X: 0 } } })), /committed release record/);
  for (const name of Object.keys(files)) {
    assert.throws(() => inFolder(folder => { rmSync(join(folder, name)); loadPackage({ folder, record }); }), new RegExp(`${name} is missing`));
    assert.throws(() => inFolder(folder => { writeFileSync(join(folder, name), `${files[name]} `); loadPackage({ folder, record }); }), new RegExp(`${name} differs`));
  }
});
test('the dry run content checks really run and stop on a fault', () => {
  // The real drawing map does not fit the synthetic drawings, which is a fault the check must report.
  assert.throws(() => inFolder(folder => checkContent(folder)), /question \d+ and the drawing map disagree/);
  assert.throws(() => inFolder(folder => { rmSync(join(folder, 'mock-300.json')); checkContent(folder); }), /309A package check failed/);
});
test('only an exact copy counts as hidden or visible', () => {
  assert.equal(plan(pkg, nothing).state, 'absent');
  assert.equal(plan(pkg, stored('in_review')).state, 'hidden');
  assert.equal(plan(pkg, stored('approved')).state, 'visible');
  for (const [damage, message] of [
    [rows => { rows.questions[3].reviewStatus = 'in_review'; }, /mixed or unexpected status/],
    [rows => { rows.questions[0].explanation += ' '; }, /stored text differs/],
    [rows => { rows.questions.pop(); }, /found 499/],
    [rows => { rows.questions = []; rows.receipts = []; }, /found 0/],
    [rows => { rows.privateRows.pop(); }, new RegExp(`mock questions and cards, found ${PRIVATE_COUNT - 1}`)],
    [rows => { rows.privateRows = []; }, /mock questions and cards, found 0/],
    [rows => { rows.privateRows[7].payload += ' '; }, /electrician-309a-mock item 90008: stored text differs/],
    [rows => { rows.privateRows.at(-1).contentHash = '0'.repeat(64); }, /electrician-309a-cards item \d+: stored text differs/],
    [rows => { rows.privateRows[0].questionId = 5; }, /stored text differs/],
  ]) {
    const rows = stored('approved'); damage(rows);
    const result = plan(pkg, rows);
    assert.equal(result.state, 'blocked');
    assert.match(result.problems.join(), message);
  }
  assert.equal(plan(pkg, { ...nothing, privateRows: stored('approved').privateRows }).state, 'blocked');
});
test('a damaged question stops the release', () => {
  for (const [damage, message] of [
    [list => { list[4].options[1] = list[4].options[0]; }, /four different options/],
    [list => { list[7].correctIndex = 4; }, /bad answer key/],
    [list => { list[9].question = list[8].question; }, /repeated question/],
    [list => { list[2].questionNum = 2; }, /wrong bank or number/],
    [list => { list.find(row => row.isCalc === 'yes').steps = '[{"label":"a","content":"b"}]'; }, /bad worked steps/],
  ]) { const list = JSON.parse(files['practice-500.json']); damage(list); assert.throws(() => checkRows(list, pkg.moduleTargets), message); }
});

testInReleaseDatabase('stages hidden, publishes, hides, never doubles up and rolls back on failure', async db => {
  await db.query("CREATE TABLE questions (id INT AUTO_INCREMENT PRIMARY KEY, bankKey VARCHAR(64) NOT NULL, questionNum INT NOT NULL, module VARCHAR(128) NOT NULL, difficulty VARCHAR(16), question TEXT NOT NULL, options TEXT NOT NULL, correctIndex INT NOT NULL, explanation TEXT NOT NULL, steps TEXT, tip TEXT, isCalc ENUM('yes','no') NOT NULL DEFAULT 'no', topic VARCHAR(128), cognitiveLevel ENUM('recall','application'), sourceTitle VARCHAR(255), sourceReference VARCHAR(512), sourceUrl VARCHAR(1024), blueprintObjective VARCHAR(255), reviewStatus ENUM('unreviewed','in_review','approved','rejected') NOT NULL DEFAULT 'unreviewed', reviewedBy VARCHAR(320), reviewedAt TIMESTAMP NULL, UNIQUE KEY (bankKey, questionNum)) ENGINE=InnoDB");
  await db.query('CREATE TABLE question_bank_meta (id INT AUTO_INCREMENT PRIMARY KEY, bankKey VARCHAR(64) NOT NULL UNIQUE, modules TEXT NOT NULL, moduleTargets TEXT, formulaLinks TEXT, totalQuestions INT NOT NULL, contentVersion INT NOT NULL DEFAULT 1, blueprintVersion INT NOT NULL DEFAULT 1, minCalcPerMock INT, recallTargetPct INT) ENGINE=InnoDB');
  await db.query('CREATE TABLE question_content_snapshots (id INT AUTO_INCREMENT PRIMARY KEY, releaseKey VARCHAR(128) NOT NULL, bankKey VARCHAR(64) NOT NULL, questionId INT NOT NULL, questionNum INT NOT NULL, sourceContentVersion INT NOT NULL, contentHash VARCHAR(64) NOT NULL, payload MEDIUMTEXT NOT NULL, UNIQUE KEY (releaseKey, questionId)) ENGINE=InnoDB');
  await db.query("INSERT INTO questions (bankKey,questionNum,module,question,options,correctIndex,explanation,reviewStatus) VALUES ('other-bank',1,'m','q','[]',0,'e','approved')");
  await db.query("INSERT INTO question_bank_meta (bankKey,modules,totalQuestions) VALUES ('other-bank','[]',1)");
  await db.query("INSERT INTO question_content_snapshots (releaseKey,bankKey,questionId,questionNum,sourceContentVersion,contentHash,payload) VALUES ('other-release','other-bank',1,1,0,'x','{}')");
  const one = async sql => Number(Object.values((await db.query(sql))[0][0])[0]);
  const visible = () => one("SELECT COUNT(*) FROM questions WHERE bankKey = 'electrician-309a' AND reviewStatus NOT IN ('in_review','rejected')");
  const all = () => one('SELECT COUNT(*) FROM questions');
  const snapshots = () => one('SELECT COUNT(*) FROM question_content_snapshots');
  const reserved = () => one(`SELECT COUNT(*) FROM question_content_snapshots WHERE releaseKey = '${PRIVATE_KEY}'`);

  // The last write of each step fails: nothing may remain, including when it is the publish step.
  const execute = db.execute.bind(db);
  const failOn = (start, turn = 1) => { let seen = 0; db.execute = (sql, values) => { if (sql.startsWith(start) && ++seen === turn) throw new Error('synthetic failure'); return execute(sql, values); }; };
  await assert.rejects(change(db, pkg, 'publish'), /needs the bank to be hidden, but it is absent/);
  // The practice receipts, the mock questions and cards, and the last write.
  for (const [start, turn] of [['INSERT INTO question_content_snapshots', 1], ['INSERT INTO question_content_snapshots', 2], ['INSERT INTO question_bank_meta', 1]]) {
    failOn(start, turn);
    await assert.rejects(change(db, pkg, 'stage'), /synthetic failure/);
    db.execute = execute;
    assert.deepEqual([await all(), await snapshots()], [1, 1]);
  }
  // A write that leaves one wrong card is caught by the read-back.
  db.execute = (sql, values) => sql.startsWith('INSERT INTO question_content_snapshots') && values[0] === PRIVATE_KEY
    ? execute(sql, [...values.slice(0, -1), '{}']) : execute(sql, values);
  await assert.rejects(change(db, pkg, 'stage'), /read-back failed.*electrician-309a-cards/);
  db.execute = execute;
  assert.deepEqual([await all(), await snapshots()], [1, 1]);
  await assert.rejects(change(db, { ...pkg, privateRows: pkg.privateRows.slice(1) }, 'stage'), /package changed/);

  assert.equal((await status(db, pkg)).state, 'absent');
  assert.deepEqual(await change(db, pkg, 'stage'), { state: 'hidden', changed: 500, privateRows: PRIVATE_COUNT });
  assert.equal((await status(db, pkg)).state, 'hidden');
  assert.deepEqual([await all(), await visible(), await reserved(), await snapshots()], [501, 0, PRIVATE_COUNT, 501 + PRIVATE_COUNT]);
  // The server finds and accepts exactly what the script stored.
  const server = await tsImport('../server/electrician309aPrivate.ts', import.meta.url);
  assert.equal(server.electrician309aPrivateReleaseKey(RELEASE_KEY), PRIVATE_KEY);
  for (const set of ['mock', 'cards']) {
    const [rows] = await db.query('SELECT questionNum,contentHash,payload FROM question_content_snapshots WHERE releaseKey = ? AND bankKey = ? ORDER BY questionNum', [PRIVATE_KEY, server.STORED[set].bankKey]);
    const source = JSON.parse(files[record[set].file]);
    assert.deepEqual(server.openElectrician309aRows(set, rows, record[set]), source.questions ?? source);
  }
  // Nothing reserved is stored where practice routes read.
  assert.equal(await one(`SELECT COUNT(*) FROM questions WHERE bankKey = '${BANK}' AND questionNum NOT BETWEEN 1001 AND 1500`), 0);
  assert.deepEqual(await change(db, pkg, 'stage'), { state: 'hidden', changed: 0 });
  failOn('UPDATE question_bank_meta');
  await assert.rejects(change(db, pkg, 'publish'), /synthetic failure/);
  db.execute = execute;
  assert.equal(await visible(), 0);
  assert.deepEqual(await change(db, pkg, 'publish'), { state: 'visible', changed: 500 });
  assert.deepEqual(await change(db, pkg, 'publish'), { state: 'visible', changed: 0 });
  assert.equal(await visible(), 500);
  assert.equal((await status(db, pkg)).state, 'visible');
  await assert.rejects(change(db, pkg, 'stage'), /needs the bank to be absent, but it is visible/);
  assert.deepEqual(await change(db, null, 'hide'), { state: 'hidden', changed: 500 });
  assert.equal(await reserved(), PRIVATE_COUNT);
  assert.deepEqual([await all(), await visible(), await one("SELECT COUNT(*) FROM questions WHERE bankKey = 'other-bank' AND reviewStatus = 'approved'")], [501, 0, 1]);
  // An altered or missing mock question blocks publishing. The emergency switch still works and keeps the rest.
  const [[row]] = await db.query(`SELECT * FROM question_content_snapshots WHERE releaseKey = '${PRIVATE_KEY}' AND questionId = 90100`);
  await db.query('UPDATE question_content_snapshots SET payload = ? WHERE id = ?', ['{}', row.id]);
  await assert.rejects(change(db, pkg, 'publish'), /electrician-309a-mock item 90100: stored text differs/);
  await db.query('DELETE FROM question_content_snapshots WHERE id = ?', [row.id]);
  await assert.rejects(change(db, pkg, 'publish'), /mock questions and cards, found/);
  assert.deepEqual(await change(db, null, 'hide'), { state: 'hidden', changed: 0 });
  assert.equal(await reserved(), PRIVATE_COUNT - 1);
  await db.query('INSERT INTO question_content_snapshots SET ?', [row]);
  await change(db, pkg, 'publish');
  await db.query("UPDATE questions SET correctIndex = 3 - correctIndex WHERE bankKey = 'electrician-309a' AND questionNum = 1200");
  await assert.rejects(change(db, pkg, 'publish'), /stored text differs/);
  assert.deepEqual(await change(db, null, 'hide'), { state: 'hidden', changed: 500 });
  assert.deepEqual([await visible(), await one("SELECT COUNT(*) FROM questions WHERE bankKey = 'other-bank' AND reviewStatus = 'approved'")], [0, 1]);
});

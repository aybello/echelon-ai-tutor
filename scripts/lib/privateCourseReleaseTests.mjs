/** The same release tests for every electrician course. The real packages are private and CI never has them, so everything here uses synthetic files. */
import { testInReleaseDatabase } from './releaseTestDatabase.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * release         the course's release script, as a module
 * script          its file name in scripts/
 * synthetic       { files, record } from the course's fixture
 * topicCounts     questions for each topic on the published exam
 * contentFault    { message, damage(folder) }: a fault that only the real content rules can see
 * serverReader    loads the server code that reads the stored rows
 */
export function testPrivateCourseRelease({ release, script, label, synthetic: { files, record }, topicCounts, contentFault, serverReader }) {
  const { change, checkContent, checkRows, loadPackage, plan, readRecord, status, BANK, PRIVATE_KEY } = release;
  /** Write a package folder, let the test change it, and remove it afterwards. */
  function inFolder(run) {
    const folder = mkdtempSync(join(tmpdir(), 'electrician-package-'));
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
    assert.deepEqual(Object.values(pkg.moduleTargets), topicCounts);
    const numbers = bankKey => pkg.privateRows.filter(row => row.bankKey === bankKey).map(row => row.questionNum);
    assert.deepEqual([numbers(`${BANK}-mock`).length, numbers(`${BANK}-mock`)[0], numbers(`${BANK}-mock`).at(-1)], [record.mock.count, 90001, 90000 + record.mock.count]);
    assert.deepEqual(numbers(`${BANK}-cards`), Array.from({ length: record.cards.count }, (_, i) => i + 1));
  });
  test('a missing package stops every mode except hide with a plain message and no output that looks like a pass', () => {
    const absent = join(tmpdir(), 'electrician-package-that-does-not-exist');
    const runScript = mode => spawnSync(process.execPath, [fileURLToPath(new URL(`../${script}`, import.meta.url)), `--mode=${mode}`, `--package=${absent}`], { encoding: 'utf8' });
    for (const mode of ['dry-run', 'preflight', 'stage', 'publish', 'verify']) {
      const run = runScript(mode);
      assert.equal(run.status, 1);
      assert.equal(run.stdout, '');
      assert.match(run.stderr, new RegExp(`Ask the owner for the ${label} package`));
    }
    // The emergency switch gets past the package and stops only because this test has no database.
    assert.match(runScript('hide').stderr, /DATABASE_URL is required/);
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
    assert.throws(() => inFolder(folder => { contentFault.damage?.(folder); checkContent(folder); }), contentFault.message);
    assert.throws(() => inFolder(folder => { rmSync(join(folder, record.mock.file)); checkContent(folder); }), new RegExp(`${label} package check failed`));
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
      [rows => { rows.privateRows[7].payload += ' '; }, new RegExp(`${BANK}-mock item 90008: stored text differs`)],
      [rows => { rows.privateRows.at(-1).contentHash = '0'.repeat(64); }, new RegExp(`${BANK}-cards item \\d+: stored text differs`)],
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
    const visible = () => one(`SELECT COUNT(*) FROM questions WHERE bankKey = '${BANK}' AND reviewStatus NOT IN ('in_review','rejected')`);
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
    await assert.rejects(change(db, pkg, 'stage'), new RegExp(`read-back failed.*${BANK}-cards`));
    db.execute = execute;
    assert.deepEqual([await all(), await snapshots()], [1, 1]);
    await assert.rejects(change(db, { ...pkg, privateRows: pkg.privateRows.slice(1) }, 'stage'), /package changed/);

    assert.equal((await status(db, pkg)).state, 'absent');
    assert.deepEqual(await change(db, pkg, 'stage'), { state: 'hidden', changed: 500, privateRows: PRIVATE_COUNT });
    assert.equal((await status(db, pkg)).state, 'hidden');
    assert.deepEqual([await all(), await visible(), await reserved(), await snapshots()], [501, 0, PRIVATE_COUNT, 501 + PRIVATE_COUNT]);
    // The server finds and accepts exactly what the script stored.
    const server = await serverReader();
    assert.equal(server.privateReleaseKey, PRIVATE_KEY);
    for (const set of ['mock', 'cards']) {
      const [rows] = await db.query('SELECT questionNum,contentHash,payload FROM question_content_snapshots WHERE releaseKey = ? AND bankKey = ? ORDER BY questionNum', [PRIVATE_KEY, server.stored[set].bankKey]);
      const source = JSON.parse(files[record[set].file]);
      assert.deepEqual(server.openRows(set, rows, record[set]), source.questions ?? source);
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
    await assert.rejects(change(db, pkg, 'publish'), new RegExp(`${BANK}-mock item 90100: stored text differs`));
    await db.query('DELETE FROM question_content_snapshots WHERE id = ?', [row.id]);
    await assert.rejects(change(db, pkg, 'publish'), /mock questions and cards, found/);
    assert.deepEqual(await change(db, null, 'hide'), { state: 'hidden', changed: 0 });
    assert.equal(await reserved(), PRIVATE_COUNT - 1);
    await db.query('INSERT INTO question_content_snapshots SET ?', [row]);
    await change(db, pkg, 'publish');
    await db.query(`UPDATE questions SET correctIndex = 3 - correctIndex WHERE bankKey = '${BANK}' AND questionNum = 1200`);
    await assert.rejects(change(db, pkg, 'publish'), /stored text differs/);
    assert.deepEqual(await change(db, null, 'hide'), { state: 'hidden', changed: 500 });
    assert.deepEqual([await visible(), await one("SELECT COUNT(*) FROM questions WHERE bankKey = 'other-bank' AND reviewStatus = 'approved'")], [0, 1]);
  });
}

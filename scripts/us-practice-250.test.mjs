import { test } from 'node:test';
import { tsImport } from 'tsx/esm/api';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { COLUMNS, digest, mapRow } from './lib/pennsylvaniaRelease.mjs';
import { insertOnlyRelease } from './lib/addendaRelease.mjs';
import { assemble, loadPackage, plan, publish } from './us-practice-250.mjs';
import { verifyPublic } from './verify-us-practice-250.mjs';

const pkg = loadPackage();
const read = name => JSON.parse(readFileSync(new URL('../content/' + name, import.meta.url), 'utf8'));
const local = {
  'us-texas-class-d-water': read('us-texas-class-d-water/texas-class-d-reviewed-package.json').questions,
  'pa-wastewater-treatment-part1-general': read('us-banks/pa-wastewater-treatment-part1-general/questions/bank-122.json'),
};

function baseline() {
  // The original Class I banks are external. A synthetic baseline exercises
  // numbering and readiness checks without representing a live comparison.
  const questions = [], meta = [];
  for (const bank of pkg.banks) {
    const original = local[bank.key];
    const modules = original ? [...new Set(original.map(q => q.module))] : bank.modules;
    for (let i = 0; i < bank.live; i++) {
      const source = original?.[i] ?? {
        bankKey: bank.key, questionNum: i + 1, module: modules[i % modules.length],
        question: 'Fixture ' + i, options: ['A', 'B', 'C', 'D'], correctIndex: i % 4,
        isCalc: i < (bank.key === 'us-class1-water' ? 20 : 18) ? 'yes' : 'no',
        explanation: 'Disposable Class I rehearsal item.',
      };
      const steps = Array.isArray(source.steps) ? JSON.stringify(source.steps) : source.steps;
      questions.push({ id: questions.length + 1, ...mapRow({ ...source, steps }), reviewStatus: 'approved' });
    }
    meta.push({ bankKey: bank.key, modules: JSON.stringify(modules), totalQuestions: bank.live });
  }
  return { meta, questions, receipts: [] };
}

test('four distinct banks reach 250 with the expected module coverage and calculations', () => {
  assert.equal(pkg.total, 360);
  assert.deepEqual(pkg.banks.map(b => [b.live, b.added, b.total, b.modules.length, b.rows.filter(q => q.isCalc === 'yes').length]),
    [[120, 130, 250, 8, 18], [200, 50, 250, 5, 8], [198, 52, 250, 4, 6], [122, 128, 250, 9, 32]]);
  for (const { rows, key, live } of pkg.banks) {
    rows.forEach((r, i) => {
      assert.equal(r.questionNum, live + 1 + i);
      assert.equal(r.bankKey, key);
      assert.ok(JSON.parse(r.options)[r.correctIndex]);
      assert.doesNotMatch(r.explanation, /×\s*×|\.\. Substitute/);
    });
  }
  assert.deepEqual(plan(pkg, baseline()).problems, []);
});

test('source or editorial changes require a new reviewed hash and repeated source IDs fail', () => {
  const { selection } = read('us-practice-250/selection.json');
  const items = selection['us-texas-class-d-water'];
  items[0][3] = { question: 'A later revision' };
  assert.notEqual(assemble(selection).packageSha256, pkg.packageSha256);
  items[1] = items[0];
  assert.throws(() => assemble(selection));
});

test('incomplete, hidden, overlapping and renumbered bases never authorize an insert', () => {
  for (const change of [
    s => s.questions.pop(),
    s => { s.questions[0].reviewStatus = 'in_review'; },
    s => { s.questions[0].questionNum = 0; },
    s => { s.questions[0].options = '["A","B","C"]'; },
    s => { s.questions[0].options = JSON.stringify(['A','B','C','X'.repeat(20_001)]); },
    s => { s.questions[0].options = '["A","B","B","C"]'; },
    s => { s.questions[0].steps = 'not JSON'; },
    s => { s.questions[0].correctIndex = 4; },
    s => { s.questions[0].module = 'Wrong section'; },
    s => { s.questions[0].question = pkg.banks[0].rows[0].question.toUpperCase(); },
    s => { s.meta[0].modules = '[]'; },
    s => { s.meta[0].totalQuestions = 0; },
    s => { s.receipts.push({}); },
  ]) {
    const state = baseline();
    change(state);
    assert.equal(plan(pkg, state).state, 'blocked');
  }
});

// Reproduce the original December release format independently of the writer.
function published() {
  const state = baseline();
  for (const bank of pkg.banks) {
    state.meta.find(m => m.bankKey === bank.key).totalQuestions = 250;
    for (const [index, row] of bank.rows.entries()) {
      const id = state.questions.length + 1;
      const reviewedAt = new Date('2026-12-24T16:32:44.000Z');
      const inserted = { id, ...row, reviewStatus: 'approved', reviewedBy: 'echelon-ai-content-review:2026-12-24', reviewedAt };
      const payload = { kind: 'additive-insert', before: null, packageSha256: pkg.packageSha256,
        sourceItemId: bank.itemIds[index], inserted };
      state.questions.push(inserted);
      state.receipts.push({
        releaseKey: pkg.releaseKey, bankKey: bank.key, questionNum: row.questionNum,
        questionId: id, sourceContentVersion: 0, contentHash: digest(payload), payload: JSON.stringify(payload),
      });
    }
  }
  return state;
}

test('read-back requires the appended rows and their matching receipts', () => {
  const state = published();
  state.receipts.reverse();
  assert.equal(plan(pkg, state).state, 'already-published');
  state.receipts[0].questionId++;
  assert.equal(plan(pkg, state).state, 'blocked');
  state.receipts[0].questionId--;
  state.questions.at(-1).question = 'Unexpected edit';
  assert.equal(plan(pkg, state).state, 'blocked');
});

test('both preflight and verification require exactly the reviewed modules, regardless of order', () => {
  for (const state of [baseline(), published()]) {
    const first = state.meta[0], modules = JSON.parse(first.modules);
    first.modules = JSON.stringify([...modules].reverse());
    assert.deepEqual(plan(pkg, state).problems, []);
    for (const invalid of [
      '[]', 'null', 'invalid JSON', JSON.stringify({ modules }),
      JSON.stringify([...modules, 'Retired module']), JSON.stringify([modules[1], ...modules.slice(1)]),
      JSON.stringify([...modules, modules[0]]),
    ]) {
      first.modules = invalid;
      assert.match(plan(pkg, state).problems.join(), /exact reviewed module list/);
    }
    first.modules = JSON.stringify(modules);
    state.meta.push({ ...first });
    assert.equal(plan(pkg, state).state, 'blocked');
  }
});

test('verification rejects damaged, swapped and wrongly attributed receipts, even with internally consistent hashes', () => {
  const original = published();
  for (const corrupt of [
    ([a]) => { delete a.contentHash; },
    ([a]) => { a.contentHash = '0'.repeat(64); },
    ([a, b]) => { [a.contentHash, b.contentHash] = [b.contentHash, a.contentHash]; },
    ([a]) => { a.payload = 'invalid JSON'; },
    ([a, b]) => { a.payload = b.payload; a.contentHash = b.contentHash; },
    ([a]) => { a.sourceContentVersion = 1; },
    ([a]) => { a.releaseKey = 'another-release'; },
    ([a, b]) => { Object.assign(a, b); },
    ...[
      p => { p.sourceItemId = 'another-source'; },
      p => { p.packageSha256 = '0'.repeat(64); },
      p => { p.inserted.reviewedBy = 'different-reviewer'; },
      p => { p.inserted.reviewedAt = '2026-12-24T16:32:45.000Z'; },
      p => { p.inserted.correctIndex = (p.inserted.correctIndex + 1) % 4; },
    ].map(change => ([a]) => {
      const payload = JSON.parse(a.payload);
      change(payload);
      a.payload = JSON.stringify(payload);
      a.contentHash = digest(payload);
    }),
  ]) {
    const receipts = original.receipts.map(r => ({ ...r }));
    corrupt(receipts);
    const result = plan(pkg, { ...original, receipts });
    assert.equal(result.state, 'blocked');
    assert.match(result.problems.join(), /receipt/);
  }
  original.questions.at(-1).reviewedAt = null;
  assert.equal(plan(pkg, original).state, 'blocked');
});

test('the other insert-only importers can still target a subset of live modules', () => {
  const other = insertOnlyRelease({ state: 'fixture', RELEASE_KEY: 'fixture', ACTOR: 'fixture' });
  const state = baseline();
  state.meta[0].modules = JSON.stringify([...pkg.banks[0].modules, 'Other existing module']);
  assert.equal(other.plan(pkg, state).state, 'ready');
  const existing = published();
  existing.receipts = existing.receipts.map(({ bankKey, questionId, questionNum, contentHash }) =>
    ({ bankKey, questionId, questionNum, contentHash }));
  assert.equal(other.plan(pkg, existing).state, 'already-published');
});

test('all 64 worked additions match their keyed answer at the stated precision', async () => {
  const { calculate } = await tsImport('../server/nyGrade/arithmetic.ts', import.meta.url);
  const math = pkg.banks.flatMap(b => b.rows).filter(r => r.isCalc === 'yes');
  assert.equal(math.length, 64);
  for (const row of math) {
    const answer = JSON.parse(row.options)[row.correctIndex];
    const [, whole, decimal = ''] = /^(-?[\d,]+)(?:\.(\d+))?(?=\s|%|$)/.exec(answer);
    const expression = JSON.parse(row.steps)[1].c.replaceAll('×', '*').replaceAll('÷', '/').replaceAll('−', '-');
    assert.equal(calculate(expression, decimal.length), BigInt(whole.replaceAll(',', '') + decimal), row.bankKey + ' ' + row.questionNum);
  }
});

// The safety preload only permits an explicitly disposable, loopback CI
// connection. Temporary tables shadow persistent tables on this connection
// and disappear on close. No application data is used as a test fixture.
const database = process.env.ECHELON_TEST_DATABASE === 'I_UNDERSTAND_THIS_IS_A_DISPOSABLE_LOCAL_DATABASE'
  && process.env.DATABASE_URL;
test('publishes 250 usable items per course atomically and issues the original mock forms', {
  skip: !database && 'requires a guarded local MySQL fixture',
}, async () => {
  const { assertPreloaded } = await import('./test-safety.cjs');
  assertPreloaded();
  const { default: mysql } = await import('mysql2/promise');
  const { parseLearnerQuestions } = await tsImport('../server/routers/quizRouter.ts', import.meta.url);
  const { selectBlueprintQuestions } = await tsImport('../server/mockBlueprint.ts', import.meta.url);
  const { mockSpecification, selectMockQuestions } = await tsImport('../server/mockExamSession.ts', import.meta.url);
  const { usMockBlueprintForBank } = await tsImport('../server/usMockBlueprint.ts', import.meta.url);
  // Match the release client. The server session is UTC, but mysql2 binds
  // dates in the host's local time unless its own time zone is explicit.
  const db = await mysql.createConnection({ uri: database, timezone: 'Z', multipleStatements: false });
  try {
    await db.query("SET SESSION time_zone = '+00:00'");
    await db.query("CREATE TEMPORARY TABLE questions (id INT AUTO_INCREMENT PRIMARY KEY, bankKey VARCHAR(64) NOT NULL, questionNum INT NOT NULL, module VARCHAR(128) NOT NULL, difficulty VARCHAR(16), question TEXT NOT NULL, options TEXT NOT NULL, correctIndex INT NOT NULL, explanation TEXT NOT NULL, steps TEXT, tip TEXT, isCalc ENUM('yes','no') NOT NULL DEFAULT 'no', topic VARCHAR(128), cognitiveLevel ENUM('recall','application'), sourceTitle VARCHAR(255), sourceReference VARCHAR(512), sourceUrl VARCHAR(1024), blueprintObjective VARCHAR(255), reviewStatus ENUM('unreviewed','in_review','approved','rejected') NOT NULL DEFAULT 'unreviewed', reviewedBy VARCHAR(320), reviewedAt TIMESTAMP NULL, UNIQUE KEY (bankKey, questionNum))");
    await db.query('CREATE TEMPORARY TABLE question_bank_meta (id INT AUTO_INCREMENT PRIMARY KEY, bankKey VARCHAR(64) NOT NULL UNIQUE, modules TEXT NOT NULL, moduleTargets TEXT, formulaLinks TEXT, totalQuestions INT NOT NULL, contentVersion INT NOT NULL DEFAULT 1, blueprintVersion INT NOT NULL DEFAULT 1, minCalcPerMock INT, recallTargetPct INT)');
    await db.query('CREATE TEMPORARY TABLE question_content_snapshots (id INT AUTO_INCREMENT PRIMARY KEY, releaseKey VARCHAR(128) NOT NULL, bankKey VARCHAR(64) NOT NULL, questionId INT NOT NULL, questionNum INT NOT NULL, sourceContentVersion INT NOT NULL, contentHash VARCHAR(64) NOT NULL, payload MEDIUMTEXT NOT NULL, capturedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE KEY (releaseKey, questionId))');
    const seed = baseline();
    for (const bank of pkg.banks) {
      const rows = seed.questions.filter(q => q.bankKey === bank.key);
      // Model the original Class I pools at twice each mock quota, minus
      // two spare distribution questions. These originals are private.
      if (bank.key.startsWith('us-class1-')) {
        let i = 0;
        for (const area of usMockBlueprintForBank(bank.key, 2025)) {
          for (let n = 0; n < 2 * area.total && i < rows.length; n++) {
            Object.assign(rows[i++], {
              module: area.module,
              isCalc: n < 2 * area.calculations ? 'yes' : 'no',
              cognitiveLevel: n >= 2 * area.calculations && n < 2 * (area.calculations + area.recall)
                ? 'recall' : 'application',
            });
          }
        }
      }
      await db.query(`INSERT INTO questions (${COLUMNS.map(c => '`' + c + '`').join(',')},reviewStatus) VALUES ?`,
        [rows.map(row => [...COLUMNS.map(c => row[c]), 'approved'])]);
      await db.execute('INSERT INTO question_bank_meta (bankKey,modules,totalQuestions) VALUES (?,?,?)',
        [bank.key, JSON.stringify(bank.modules), bank.live]);
    }
    const read = async () => ({
      questions: (await db.query('SELECT * FROM questions ORDER BY id'))[0],
      meta: (await db.query('SELECT * FROM question_bank_meta ORDER BY id'))[0],
      receipts: (await db.query('SELECT * FROM question_content_snapshots ORDER BY id'))[0],
    });
    const before = await read();
    assert.equal(plan(pkg, before).state, 'ready');
    assert.equal(before.questions.length, 640);
    const execute = db.execute.bind(db);
    let updates = 0;
    db.execute = (sql, args) => {
      if (sql.startsWith('UPDATE question_bank_meta') && ++updates === 4) throw Error('last bank failure');
      return execute(sql, args);
    };
    await assert.rejects(publish(db, pkg), /last bank failure/);
    db.execute = execute;
    assert.deepEqual(await read(), before);

    const reviewedAt = new Date('2026-12-24T16:32:44.000Z');
    assert.equal((await publish(db, pkg, reviewedAt)).inserted, 360);
    const after = await read();
    assert.ok(after.questions.slice(640).every(row => row.reviewedAt.getTime() === reviewedAt.getTime()));
    assert.equal(plan(pkg, after).state, 'already-published');
    assert.deepEqual(after.questions.slice(0, 640), before.questions);
    assert.equal(after.receipts.length, 360);
    for (const meta of after.meta) {
      assert.equal(meta.totalQuestions, 250);
      assert.equal(meta.contentVersion, 2);
      const rows = after.questions.filter(q => q.bankKey === meta.bankKey);
      const pool = parseLearnerQuestions(rows);
      assert.equal(pool.length, 250, meta.bankKey);
      assert.deepEqual(pool.map(q => q.id), Array.from({ length: 250 }, (_, i) => i + 1));
      assert.deepEqual(new Set(pool.map(q => q.module)), new Set(JSON.parse(meta.modules)));
      const spec = mockSpecification(meta.bankKey);
      const blueprint = usMockBlueprintForBank(meta.bankKey, meta.bankKey.startsWith('us-class1-') ? 2025 : 1);
      const mock = blueprint ? selectBlueprintQuestions(pool, blueprint, spec.count, () => 0.5)
        : selectMockQuestions(pool, {}, spec.count, () => 0.5);
      assert.equal(new Set(mock.map(q => q.id)).size, meta.bankKey === 'us-texas-class-d-water' ? 60 : 100);
    }
    assert.equal((await publish(db, pkg)).inserted, 0);
    assert.deepEqual(await read(), after);
  } finally {
    await db.end();
  }
});

test('the public check distinguishes a full release from stale catalog, bank, mock and chapter data', async () => {
  const products = pkg.banks.map(b => ({ key: b.key, questionCount: 250 }));
  const snapshot = pkg.banks.map(({ key, modules }, i) => ({
    'quiz.getCourseInventory': { courseKey: key, totalQuestions: 250, calculationQuestions: 30,
      conceptualCards: 220, mockQuestions: i ? 100 : 60 },
    'quiz.getBankMeta': { bankKey: key, modules, totalQuestions: 250 },
    'quiz.getModuleOverviews': Object.fromEntries(modules.map(title => [title, { title }])),
  }));
  const read = async (route, input) => route === 'stripe.getCommercialAvailability' ? { products }
    : snapshot[pkg.banks.findIndex(bank => bank.key === (input.bankKey ?? input.courseKey))][route];
  assert.equal((await verifyPublic(read)).ok, true);
  products[0].questionCount = 120;
  snapshot[0]['quiz.getCourseInventory'].mockQuestions = 100;
  snapshot[1]['quiz.getBankMeta'].totalQuestions = 200;
  snapshot[2]['quiz.getCourseInventory'].conceptualCards = 160;
  snapshot[3]['quiz.getModuleOverviews'] = null;
  const report = await verifyPublic(read);
  assert.equal(report.ok, false);
  assert.deepEqual(report.results.map(r => r.problems.length), [2, 1, 1, 1]);
  assert.equal(report.results[3].missingNotes, 9);
  await assert.rejects(verifyPublic(async () => { throw Error('offline'); }), /offline/);
});

import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import { tsImport } from 'tsx/esm/api';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { COLUMNS, digest, mapRow } from './lib/pennsylvaniaRelease.mjs';
import { insertOnlyRelease } from './lib/addendaRelease.mjs';
import { assemble, loadPackage, plan, publish } from './us-practice-250.mjs';
import { assemble as assemble500, loadPackage as load500, plan as plan500, publish as publish500 } from './us-class1-500.mjs';
import { assemble as assemblePair, loadPackage as loadPair, plan as planPair, publish as publishPair } from './us-texas-pa-500.mjs';
import * as plains from './us-il-ks-500.mjs';
import * as north from './us-mn-abc-dist-500.mjs';
import { pattern } from './lib/usPracticeExpansion.mjs';
import { verifyPublic } from './verify-us-practice-250.mjs';

const pkg = loadPackage();
const expansion = load500();
const statePair = loadPair();
const independent = [plains, north].map(api => ({ ...api, release: api.loadPackage() }));
const { usMockBlueprintForBank } = await tsImport('../server/usMockBlueprint.ts', import.meta.url);
const read = name => JSON.parse(readFileSync(new URL('../content/' + name, import.meta.url), 'utf8'));
const local = {
  'us-texas-class-d-water': read('us-texas-class-d-water/texas-class-d-reviewed-package.json').questions,
  'pa-wastewater-treatment-part1-general': read('us-banks/pa-wastewater-treatment-part1-general/questions/bank-122.json'),
};

// The exam-review CI job fetches this exact object. Parse the two approved
// exports in memory and never write question text to test fixtures or logs.
const exportCommit = 'd118897a0b63abe0ca4e3a0bf1539c233323787c';
for (const { key } of expansion.banks) {
  const path = 'docs/exam-bank-export/2026-11-16/bank-' + key + '.json';
  const rows = JSON.parse(execFileSync('git', ['show', exportCommit + ':' + path], {encoding: 'utf8'}));
  local[key] = rows.map(row => ({ ...row, options: JSON.parse(row.options) }));
}

function baseline() {
  const questions = [], meta = [];
  for (const bank of pkg.banks) {
    const original = local[bank.key];
    assert.equal(original.length, bank.live);
    const modules = [...new Set(original.map(q => q.module))];
    for (const source of original) {
      const steps = Array.isArray(source.steps) ? JSON.stringify(source.steps) : source.steps;
      questions.push({ id: questions.length + 1, ...mapRow({ ...source, steps }), reviewStatus: 'approved' });
    }
    const profile = usMockBlueprintForBank(bank.key, 2025);
    const moduleTargets = profile && JSON.stringify(Object.fromEntries(profile.map(a => [a.module, a.total])));
    meta.push({ bankKey: bank.key, blueprintVersion: 1, moduleTargets, modules: JSON.stringify(modules), totalQuestions: bank.live });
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

test('water expansions use fresh draft IDs and distinct prompts across all practice packages', () => {
  const ids = new Set(), prompts = new Set();
  for (const release of [pkg, expansion, statePair, ...independent.map(entry => entry.release)]) {
    for (const bank of release.banks) {
      for (const [index, row] of bank.rows.entries()) {
        const id = bank.itemIds[index], stem = pattern(row.question);
        assert.ok(!ids.has(id) && !prompts.has(stem), id);
        ids.add(id);
        prompts.add(stem);
      }
    }
  }
});

test('multi-state distribution requires the corrected originals before inserting', () => {
  const key = 'abc-water-distribution';
  const raw = JSON.parse(readFileSync(new URL('../content/us-banks/' + key + '/questions/bank-250.json', import.meta.url)));
  const corrected = north.originalRows(key);
  const { release, plan } = independent[1];
  const state = {
    questions: release.banks.flatMap(b => north.originalRows(b.key)).map((r, i) =>
      ({ ...r, id: i + 1, reviewStatus: 'approved' })),
    meta: release.banks.map(b => ({ bankKey: b.key, modules: JSON.stringify(b.modules),
      totalQuestions: 250, moduleTargets: null, blueprintVersion: 1, contentVersion: 2 })),
    receipts: [],
  };
  const before = raw.map(q => mapRow({ ...q, steps: Array.isArray(q.steps) ? JSON.stringify(q.steps) : q.steps }));
  assert.equal(plan(release, state).state, 'ready');
  const originals = state.questions.filter(q => q.bankKey === key);
  for (const i of [242, corrected.findIndex((q, n) => q.question !== before[n].question)]) {
    Object.assign(originals[i], before[i]);
    assert.equal(plan(release, state).state, 'blocked');
    Object.assign(originals[i], corrected[i]);
  }
});

for (const { release, originalRows, plan } of independent) {
  test(release.releaseKey + ' requires reviewed originals and matching mocks', () => {
    const seed = () => ({
      questions: release.banks.flatMap(bank => originalRows(bank.key)).map((row, i) =>
        ({ ...row, id: i + 1, reviewStatus: 'approved' })),
      meta: release.banks.map(bank => ({
        bankKey: bank.key, modules: JSON.stringify(bank.modules), totalQuestions: 250,
        moduleTargets: null, blueprintVersion: 1, contentVersion: 1,
      })),
      receipts: [],
    });
    const ready = plan(release, seed());
    assert.deepEqual(ready.problems, []);
    assert.equal(ready.state, 'ready');
    for (const bank of release.banks) {
      const keys = [0, 1, 2, 3].map(index => bank.rows.filter(q => q.correctIndex === index).length);
      assert.deepEqual(keys.sort((a,b) => a-b), bank.key === 'mn-water-supply' ? [59,61,63,67] : [62,62,63,63]);
      assert.equal(bank.rows.length, 250);
      assert.equal(bank.rows.filter(q => q.isCalc === 'yes').length, bank.key === 'abc-water-distribution' ? 100 : 92);
    }
    for (const alter of [
      s => { s.questions[7].explanation += ' revised'; },
      s => { s.questions[257].reviewStatus = 'rejected'; },
      s => { s.questions[0].difficulty = 'invalid'; },
      s => { s.meta[0].moduleTargets = '{}'; },
      s => { s.meta[1].blueprintVersion++; },
      s => { s.meta[0].minCalcPerMock = 25; },
      s => { s.meta[1].recallTargetPct = 30; },
      s => { s.questions.pop(); },
      s => { s.receipts.push({ questionId: 123 }); },
    ]) {
      const state = seed();
      alter(state);
      assert.equal(plan(release, state).state, 'blocked');
    }
  });

  test(release.releaseKey + ' detects stale public counts and profiles', async () => {
    const products = release.banks.map(b => ({ key: b.key, questionCount: 500 }));
    let stale = false;
    const read = async (route, input) => {
      if (!input) return { products };
      const { key, modules, calculations } = release.banks.find(b => b.key === (input.courseKey ?? input.bankKey));
      if (route === 'quiz.getBankMeta') return {bankKey: key, modules, totalQuestions: 500, blueprintVersion: stale ? 2025 : 1, minCalcPerMock: stale ? 80 : null};
      if (route === 'quiz.getModuleOverviews') return Object.fromEntries(modules.map(title => [title, { title }]));
      const math = stale ? calculations - 1 : calculations;
      return { courseKey: key, totalQuestions: 500, calculationQuestions: math, conceptualCards: 500 - math,
        mockQuestions: 100 };
    };
    assert.equal((await verifyPublic(read, release)).ok, true);
    stale = true;
    const report = await verifyPublic(read, release);
    assert.equal(report.ok, false);
    for (const r of report.results) assert.deepEqual(r.problems, ['mock blueprint version', 'unexpected mock constraints', 'calculation count']);
  });
}

async function rehearseIndependent(db, read, parseLearnerQuestions, { release, originalRows, publish }) {
  const { mockSpecification, selectMockQuestions } = await tsImport('../server/mockExamSession.ts', import.meta.url);
  const { reviewedExamRow } = await tsImport('../server/examFormatClarifications.ts', import.meta.url);
  for (const bank of release.banks) {
    await db.query('INSERT INTO questions (' + COLUMNS.map(c => '`' + c + '`').join(',') + ',reviewStatus) VALUES ?',
      [originalRows(bank.key).map(row => [...COLUMNS.map(c => row[c]), 'approved'])]);
    await db.execute('INSERT INTO question_bank_meta (bankKey,modules,totalQuestions) VALUES (?,?,?)',
      [bank.key, JSON.stringify(bank.modules), bank.live]);
  }
  const before = await read();
  const execute = db.execute.bind(db);
  let updates = 0;
  db.execute = (sql, args) => {
    if (sql.startsWith('UPDATE question_bank_meta') && ++updates === 2) throw new Error('second bank metadata failure');
    return execute(sql, args);
  };
  try {
    await assert.rejects(publish(db, release), /second bank metadata failure/);
  } finally { db.execute = execute; }
  assert.deepEqual(await read(), before);
  assert.equal((await publish(db, release)).inserted, 500);
  const after = await read();
  assert.deepEqual(after.questions.slice(0, before.questions.length), before.questions);
  assert.deepEqual(after.receipts.slice(0, before.receipts.length), before.receipts);
  assert.equal(after.receipts.length, before.receipts.length + 500);
  for (const { key } of release.banks) {
    const rows = after.questions.filter(q => q.bankKey === key);
    let pool = parseLearnerQuestions(rows);
    assert.deepEqual(pool.map(q => q.id), Array.from({ length: 500 }, (_, i) => i + 1));
    assert.equal(pool.filter(q => q.isCalc).length, 150);
    let edits = 0;
    for (const row of rows) {
      const expected = reviewedExamRow(key, row.questionNum, row);
      if (expected !== row) edits++;
      const parsed = pool[row.questionNum - 1];
      assert.equal(parsed.question, expected.question);
      assert.equal(parsed.explanation, expected.explanation);
      assert.equal(parsed.correctIndex, expected.correctIndex);
    }
    assert.equal(edits, {
      'il-water-supply': 11, 'ks-water-supply': 80,
      'mn-water-supply': 81, 'abc-water-distribution': 78,
    }[key]);
    const spec = mockSpecification(key);
    assert.equal(spec.count, 100);
    for (let n = 0; n < 5; n++) {
      const form = selectMockQuestions(pool, {}, spec.count, () => 0.5);
      const used = new Set(form.map(q => q.id));
      assert.equal(used.size, 100);
      pool = pool.filter(q => !used.has(q.id));
    }
    assert.equal(pool.length, 0);
  }
  assert.equal((await publish(db, release)).inserted, 0);
  assert.deepEqual(await read(), after);
  await db.execute("UPDATE question_content_snapshots SET payload = '{}' WHERE releaseKey = ? AND bankKey = ? AND questionNum = 500",
    [release.releaseKey, release.banks[1].key]);
  await assert.rejects(publish(db, release), /mismatched insert receipt/);
}

async function rehearseStatePair(db, read, before, parseLearnerQuestions) {
  const { selectBlueprintQuestions, mockBlueprintForBank } = await tsImport('../server/mockBlueprint.ts', import.meta.url);
  const { mixTexasResponses } = await tsImport('../server/texasMixedMock.ts', import.meta.url);
  const { texasReserved } = await tsImport('../shared/texasPractice.ts', import.meta.url);
  const { paPool, drawPaForm, paSupplementFloor } = await tsImport('../server/pennsylvaniaSessionPool.ts', import.meta.url);
  const { mockSpecification, selectMockQuestions } = await tsImport('../server/mockExamSession.ts', import.meta.url);
  const execute = db.execute.bind(db);
  let updates = 0;
  db.execute = (sql, args) => {
    if (sql.startsWith('UPDATE question_bank_meta') && ++updates === 2) throw Error('Part I failure');
    return execute(sql, args);
  };
  try {
    await assert.rejects(publishPair(db, statePair), /Part I failure/);
  } finally { db.execute = execute; }
  assert.deepEqual(await read(), before);
  assert.equal((await publishPair(db, statePair)).inserted, 500);
  const after = await read();
  assert.deepEqual(after.questions.slice(0, 1500), before.questions);
  assert.deepEqual(after.receipts.slice(0, 860), before.receipts);
  assert.equal(after.receipts.length, 1360);
  assert.equal(after.questions.length, 2000);
  const distinct = new Set();
  const random = () => 0.5;
  for (const meta of after.meta) {
    const key = meta.bankKey;
    const prior = before.meta.find(m => m.bankKey === key);
    const bank = statePair.banks.find(b => b.key === key);
    let pool = parseLearnerQuestions(after.questions.filter(q => q.bankKey === key));
    assert.equal(pool.length, 500);
    for (const item of pool) {
      const pattern = item.question.normalize('NFKC').toLowerCase().replace(/\d+(?:[.,]\d+)*/g, '#').replace(/[^a-z#]+/g, ' ').trim();
      assert(!distinct.has(pattern), key + ' question ' + item.id);
      distinct.add(pattern);
    }
    if (!bank) { assert.deepEqual(meta, prior); continue; }
    assert.deepEqual(meta, { ...prior, totalQuestions: 500, contentVersion: 3 });
    assert.deepEqual(pool.map(q => q.id), Array.from({ length: 500 }, (_, i) => i + 1));
    assert.equal(pool.filter(q => q.isCalc).length, bank.calculations);
    const spec = mockSpecification(key);
    if (key === 'us-texas-class-d-water') {
      const blueprint = mockBlueprintForBank(key, meta.blueprintVersion);
      assert.equal(spec.count, 60);
      for (let n = 0; n < 8; n++) {
        const form = selectBlueprintQuestions(pool, blueprint, spec.count, random);
        const mixed = mixTexasResponses(key, form, random);
        assert.equal(mixed.filter(q => texasReserved(key, q.id)).length, 3);
        for (const items of [form, mixed]) {
          assert.equal(new Set(items.map(q => q.id)).size, 60);
          assert.equal(items.filter(q => q.isCalc).length, 8);
          assert.equal(items.filter(q => q.cognitiveLevel === 'recall').length, 16);
        }
        const used = new Set(form.map(q => q.id));
        pool = pool.filter(q => !used.has(q.id));
      }
      assert.equal(pool.length, 20);
    } else {
      assert.equal(spec.count, 100);
      assert.equal(selectMockQuestions(pool, {}, spec.count, random).length, 100);
      for (let n = 0; n < 6; n++) {
        const form = drawPaForm('wastewater', paPool('wastewater', pool), random);
        const used = new Set(form.map(q => q.id));
        assert.equal(used.size, 82);
        assert.equal(form.filter(q => q.id >= paSupplementFloor).length, 8);
        pool = pool.filter(q => !used.has(q.id));
      }
      assert.equal(pool.length, 56);
    }
  }
  assert.equal(distinct.size, 2000);
  assert.equal((await publishPair(db, statePair)).inserted, 0);
  assert.deepEqual(await read(), after);
  await db.execute("UPDATE question_content_snapshots SET payload = '{}' WHERE releaseKey = ? AND bankKey = ? AND questionNum = 250",
    [pkg.releaseKey, statePair.banks[1].key]);
  await assert.rejects(publishPair(db, statePair), /original insert receipts/);
}

// The safety preload only permits an explicitly disposable, loopback CI
// connection. Temporary tables shadow persistent tables on this connection
// and disappear on close. No application data is used as a test fixture.
const database = process.env.ECHELON_TEST_DATABASE === 'I_UNDERSTAND_THIS_IS_A_DISPOSABLE_LOCAL_DATABASE'
  && process.env.DATABASE_URL;
test('rehearses the 250 and both 500 imports atomically and issues the original and extended mock forms', {
  skip: !database && 'requires a guarded local MySQL fixture',
}, async () => {
  const { assertPreloaded } = await import('./test-safety.cjs');
  assertPreloaded();
  const { default: mysql } = await import('mysql2/promise');
  const { parseLearnerQuestions } = await tsImport('../server/routers/quizRouter.ts', import.meta.url);
  const { selectBlueprintQuestions } = await tsImport('../server/mockBlueprint.ts', import.meta.url);
  const { mockSpecification, selectMockQuestions } = await tsImport('../server/mockExamSession.ts', import.meta.url);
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
      await db.query(`INSERT INTO questions (${COLUMNS.map(c => '`' + c + '`').join(',')},reviewStatus) VALUES ?`,
        [rows.map(row => [...COLUMNS.map(c => row[c]), 'approved'])]);
      await db.execute('INSERT INTO question_bank_meta (bankKey,modules,totalQuestions,moduleTargets) VALUES (?,?,?,?)',
        [bank.key, JSON.stringify(bank.modules), bank.live, seed.meta.find(m => m.bankKey === bank.key).moduleTargets]);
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

    // Exercise both releases on one connection, including a late failure
    // after all 500 inserts but before the second settings update.
    updates = 0;
    db.execute = (sql, args) => {
      if (sql.startsWith('UPDATE question_bank_meta') && ++updates === 2) throw Error('distribution failure');
      return execute(sql, args);
    };
    await assert.rejects(publish500(db, expansion), /distribution failure/);
    db.execute = execute;
    assert.deepEqual(await read(), after);
    assert.equal((await publish500(db, expansion)).inserted, 500);
    const complete = await read();
    assert.deepEqual(complete.questions.slice(0, 1000), after.questions);
    assert.deepEqual(complete.receipts.slice(0, 360), after.receipts);
    assert.equal(complete.receipts.length, 860);
    assert.equal(complete.questions.length, 1500);
    for (const meta of complete.meta) {
      const bank = expansion.banks.find(b => b.key === meta.bankKey);
      const earlier = after.meta.find(m => m.bankKey === meta.bankKey);
      if (!bank) { assert.deepEqual(meta, earlier); continue; }
      assert.deepEqual(meta, { ...earlier, totalQuestions: 500, blueprintVersion: 2025, contentVersion: 3 });
      const pool = parseLearnerQuestions(complete.questions.filter(q => q.bankKey === meta.bankKey));
      assert.equal(pool.length, 500);
      assert.equal(pool.filter(q => q.isCalc).length, bank.calculations);
      const blueprint = usMockBlueprintForBank(meta.bankKey, meta.blueprintVersion);
      for (const state of [undefined, 'HI']) {
        const spec = mockSpecification(meta.bankKey, state);
        const scored = selectBlueprintQuestions(pool, blueprint, spec.scoredCount, () => 0.25);
        const rest = pool.filter(q => !scored.includes(q));
        const extra = selectMockQuestions(rest, {}, spec.count - spec.scoredCount, () => 0.25);
        assert.equal(scored.length, 100);
        assert.equal(new Set([...scored, ...extra].map(q => q.id)).size, state ? 110 : 100);
      }
    }
    assert.equal((await publish500(db, expansion)).inserted, 0);
    assert.deepEqual(await read(), complete);
    await rehearseStatePair(db, read, complete, parseLearnerQuestions);
    await db.execute("UPDATE question_content_snapshots SET payload = '{}' WHERE releaseKey = ? AND bankKey = ? AND questionNum = 250",
      [pkg.releaseKey, expansion.banks[0].key]);
    await assert.rejects(publish500(db, expansion), /original insert receipts/);
    for (const entry of independent) await rehearseIndependent(db, read, parseLearnerQuestions, entry);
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

function at250() {
  const { questions, meta, receipts } = published();
  return { questions, meta, previousReceipts: receipts, receipts: [] };
}

test('Class I adds 250 distinct questions per course and keeps the predecessor pin', () => {
  assert.equal(expansion.previousPackageSha256, pkg.packageSha256);
  assert.equal(expansion.total, 500);
  assert.deepEqual(expansion.banks.map(b => [b.key, b.calculations, b.blueprintVersion]),
    [['us-class1-water', 52, 2025], ['us-class1-water-dist', 45, 2025]]);
  const previousIds = new Set(pkg.banks.flatMap(b => b.itemIds));
  for (const bank of expansion.banks) {
    assert.equal(bank.added, 250);
    assert.ok(bank.itemIds.every(id => !previousIds.has(id)));
    assert.deepEqual(bank.rows.map(q => q.questionNum), Array.from({length: 250}, (_, i) => i + 251));
    const counts = [0, 1, 2, 3].map(i => bank.rows.filter(q => q.correctIndex === i).length);
    assert.deepEqual(counts.sort(), [62, 62, 63, 63]);
    for (const module of bank.modules) {
      assert.deepEqual(new Set(bank.rows.filter(q => q.module === module).map(q => q.difficulty)),
        new Set(['easy', 'medium', 'hard']));
    }
  }
  assert.deepEqual(plan500(expansion, at250()).problems, []);
});

test('Class I rejects recycled sources, number-only variants and incorrect arithmetic', () => {
  const key = 'us-class1-water';
  const { selection } = read('us-class1-500/selection.json');
  const change = fn => {
    const draft = structuredClone(selection);
    fn(draft[key]);
    return () => assemble500(draft);
  };
  assert.throws(change(items => { items[0] = read('us-practice-250/selection.json').selection[key][0]; }), /repeated source/);
  assert.throws(change(items => {
    const stem = expansion.banks[0].rows.find(r => r.isCalc === 'yes').question;
    items[0][3] = { ...items[0][3], question: stem.replace(/\d/g, '8') };
  }), /numerical variant/);
  assert.throws(change(items => {
    const index = expansion.banks[0].rows.findIndex(r => r.isCalc === 'yes');
    const steps = JSON.parse(expansion.banks[0].rows[index].steps);
    steps[1].c = '1 + 99999999';
    items[index][3] = { ...items[index][3], steps };
  }), /abc-water-treatment/);
});

test('Class I cannot skip the verified 250 release, count damaged rows or downgrade another blueprint', () => {
  assert.equal(plan500(expansion, baseline()).state, 'blocked');
  const key = expansion.banks[0].key;
  for (const damage of [
    s => { s.previousReceipts = []; },
    s => { s.previousReceipts.find(r => r.bankKey === key).contentHash = 'changed'; },
    (s, q) => { q[249].explanation = 'changed'; },
    (s, q) => { q[0].correctIndex = (q[0].correctIndex + 1) % 4; },
    (s, q) => { q.find(r => r.isCalc === 'yes').steps = null; },
    s => { s.meta.find(m => m.bankKey === key).moduleTargets = '{}'; },
    (s, q) => { q[0].cognitiveLevel = null; },
    (s, q) => { q[0].steps = '[{}]'; },
    (s, q) => { q[0].question = expansion.banks[0].rows[0].question; },
    (s, q) => { q[0].reviewStatus = 'in_review'; },
    (s, q) => { q.slice(0, 200).forEach(r => { r.cognitiveLevel = 'recall'; }); },
    s => { s.meta.find(m => m.bankKey === key).blueprintVersion = 2027; },
    s => { s.receipts.push({}); },
  ]) {
    const state = at250();
    damage(state, state.questions.filter(q => q.bankKey === key));
    assert.equal(plan500(expansion, state).state, 'blocked');
  }
});

test('the Class I public check detects stale blueprint and wrong calculation mix even at 500', async () => {
  const products = expansion.banks.map(b => ({key: b.key, questionCount: 500}));
  let stale = false;
  const read = async (route, input) => {
    if (!input) return { products };
    const { key, modules, calculations, moduleTargets } = expansion.banks.find(b => b.key === (input.courseKey ?? input.bankKey));
    if (route === 'quiz.getBankMeta') return {bankKey: key, modules, moduleTargets: stale ? {} : moduleTargets, totalQuestions: 500, blueprintVersion: stale ? 1 : 2025};
    if (route === 'quiz.getModuleOverviews') return Object.fromEntries(modules.map(title => [title, { title }]));
    const math = stale ? calculations - 1 : calculations;
    return { courseKey: key, totalQuestions: 500, calculationQuestions: math, conceptualCards: 500 - math, mockQuestions: 100 };
  };
  assert.equal((await verifyPublic(read, expansion)).ok, true);
  stale = true;
  const report = await verifyPublic(read, expansion);
  assert.equal(report.ok, false);
  for (const r of report.results) assert.deepEqual(r.problems, ['mock blueprint version', 'mock module weights', 'calculation count']);
});

test('Texas and Pennsylvania add 250 per bank without changing either exam blueprint', () => {
  assert.equal(statePair.previousPackageSha256, pkg.packageSha256);
  assert.equal(statePair.total, 500);
  assert.deepEqual(statePair.banks.map(b => [b.key, b.added, b.calculations, b.expectedBlueprintVersion]),
    [['us-texas-class-d-water', 250, 67, 1], ['pa-wastewater-treatment-part1-general', 250, 121, 1]]);
  const state = at250();
  // The other pair is independent, so only these two receipt sets are needed.
  const keys = new Set(statePair.banks.map(b => b.key));
  state.previousReceipts = state.previousReceipts.filter(r => keys.has(r.bankKey));
  assert.equal(state.previousReceipts.length, 258);
  assert.deepEqual(planPair(statePair, state).problems, []);
  const ids = new Set([...pkg.banks, ...expansion.banks].flatMap(b => b.itemIds));
  for (const bank of statePair.banks) {
    assert.equal(bank.blueprintVersion, undefined);
    assert.ok(bank.itemIds.every(id => !ids.has(id)));
    assert.deepEqual(bank.rows.map(q => q.questionNum), Array.from({length: 250}, (_, i) => i + 251));
    assert.deepEqual([0, 1, 2, 3].map(i => bank.rows.filter(q => q.correctIndex === i).length).sort(), [62, 62, 63, 63]);
    for (const module of bank.modules) {
      assert.deepEqual(new Set(bank.rows.filter(q => q.module === module).map(q => q.difficulty)),
        new Set(['easy', 'medium', 'hard']));
    }
  }
});

test('Texas and Pennsylvania require reviewed sources, matching originals and both 250 receipt sets', () => {
  assert.equal(planPair(statePair, baseline()).state, 'blocked');
  for (const {key} of statePair.banks) {
    const { selection } = read('us-texas-pa-500/selection.json');
    selection[key][0] = read('us-practice-250/selection.json').selection[key][0];
    assert.throws(() => assemblePair(selection));
    for (const damage of [
      s => { s.previousReceipts = s.previousReceipts.filter(r => r.bankKey !== key); },
      s => { s.meta.find(m => m.bankKey === key).blueprintVersion = 2025; },
      (s, q) => { q[0].reviewStatus = 'in_review'; },
      (s, q) => { q[0].correctIndex = (q[0].correctIndex + 1) % 4; },
      (s, q) => { q[249].explanation = 'changed'; },
    ]) {
      const state = at250();
      damage(state, state.questions.filter(q => q.bankKey === key));
      assert.equal(planPair(statePair, state).state, 'blocked');
    }
  }
});

test('Texas and Pennsylvania read-back checks the unchanged default mocks and actual calculation mix', async () => {
  const products = statePair.banks.map(b => ({ key: b.key, questionCount: 500 }));
  let stale = false;
  const read = async (route, input) => {
    if (!input) return { products };
    const { key, modules, calculations } = statePair.banks.find(b => b.key === (input.courseKey ?? input.bankKey));
    if (route === 'quiz.getBankMeta') return {
      bankKey: key, modules, totalQuestions: 500, blueprintVersion: stale ? 2025 : 1,
      ...(key === 'us-texas-class-d-water' && {
        moduleTargets: Object.fromEntries(modules.map(title => [title, 15])), minCalcPerMock: 8, recallTargetPct: 27,
      }),
    };
    if (route === 'quiz.getModuleOverviews') return Object.fromEntries(modules.map(title => [title, { title }]));
    const math = stale ? calculations - 1 : calculations;
    return { courseKey: key, totalQuestions: 500, calculationQuestions: math, conceptualCards: 500 - math,
      mockQuestions: key === 'us-texas-class-d-water' ? 60 : 100 };
  };
  assert.equal((await verifyPublic(read, statePair)).ok, true);
  stale = true;
  const report = await verifyPublic(read, statePair);
  assert.equal(report.ok, false);
  for (const r of report.results) assert.deepEqual(r.problems, ['mock blueprint version', 'calculation count']);
});

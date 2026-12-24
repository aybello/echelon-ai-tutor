import { test } from 'node:test';
import { tsImport } from 'tsx/esm/api';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assemble, loadPackage, plan } from './us-practice-250.mjs';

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
    for (let i = 0; i < bank.live; i++) questions.push({
      id: questions.length + 1, bankKey: bank.key, questionNum: i + 1, reviewStatus: 'approved',
      question: original?.[i].question ?? 'Fixture ' + i,
    });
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

test('read-back requires the appended rows and their matching receipts', () => {
  const state = baseline();
  for (const bank of pkg.banks) {
    state.meta.find(m => m.bankKey === bank.key).totalQuestions = 250;
    for (const row of bank.rows) {
      const id = state.questions.length + 1;
      state.questions.push({ ...row, id, reviewStatus: 'approved' });
      state.receipts.push({ bankKey: bank.key, questionNum: row.questionNum, questionId: id });
    }
  }
  assert.equal(plan(pkg, state).state, 'already-published');
  state.receipts[0].questionId++;
  assert.equal(plan(pkg, state).state, 'blocked');
  state.receipts[0].questionId--;
  state.questions.at(-1).question = 'Unexpected edit';
  assert.equal(plan(pkg, state).state, 'blocked');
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

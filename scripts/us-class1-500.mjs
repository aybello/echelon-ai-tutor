// Offline by default. Verify the earlier release in the same transaction as
// these inserts. A bank of 250 unrelated rows must never pass the preflight.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tsImport } from 'tsx/esm/api';
import { insertOnlyRelease } from './lib/addendaRelease.mjs';
import { digest, projectStored } from './lib/pennsylvaniaRelease.mjs';
import { assembleBanks, loadPackage as loadPrevious, receiptMatches, validateBaseline } from './us-practice-250.mjs';

const { calculate } = await tsImport('../server/nyGrade/arithmetic.ts', import.meta.url);
const { selectBlueprintQuestions, mockBlueprintForBank } = await tsImport('../server/mockBlueprint.ts', import.meta.url);
const RELEASE_KEY = 'us-class1-water-500-20261226';
const previous = loadPrevious();
assert.equal(previous.packageSha256, '440a02579e88225ddd619ea6f6f8ef554daebd93c396744f326c38b3c637e900',
  'Reconcile the predecessor release before adding questions 251–500');
const sources = {
  'us-class1-water': { name: 'abc-water-treatment', calculationsAt250: 28,
    originalSha256: 'e3b7839c384907c10b808cd697ad613b4e76e36fb353e7f0d4fa7e685177d3c4' },
  'us-class1-water-dist': { name: 'abc-water-distribution', calculationsAt250: 24,
    originalSha256: 'dead699070a0586dc486cb27f6484eb52c6fadfb2f58da6eabf815e94eb935eb' },
};
const live = Object.fromEntries(Object.keys(sources).map(key => [key, 250]));
const countMath = rows => rows.filter(r => r.isCalc === 'yes').length;
const pattern = q => q.normalize('NFKC').toLowerCase().replace(/\d+(?:[.,]\d+)*/g, '#').replace(/[^a-z#]+/g, ' ').trim();

function checkItem(row, id) {
  assert.ok(['easy', 'medium', 'hard'].includes(row.difficulty) && row.topic?.trim(), id);
  assert.ok(['recall', 'application'].includes(row.cognitiveLevel), id);
  assert.ok(row.question.length <= 2000 && row.explanation.length <= 30000 && (row.tip?.length ?? 0) <= 10000, id);
  const options = JSON.parse(row.options);
  assert.ok(options.every(s => s.length <= 300), id);
  if (row.isCalc === 'no') return;
  assert.equal(row.cognitiveLevel, 'application', id);
  const answer = options[row.correctIndex];
  const match = /^(-?[\d,]+)(?:\.(\d+))?(?=\s|%|$)/.exec(answer.replace(/^\$/, ''));
  assert.ok(match, id);
  const [, whole, decimal = ''] = match;
  const expression = JSON.parse(row.steps)[1].c.replaceAll('×', '*').replaceAll('÷', '/').replaceAll('−', '-');
  assert.equal(calculate(expression, decimal.length), BigInt(whole.replaceAll(',', '') + decimal), id);
}

// Exercise the application's actual selector. Independent draws here measure
// pool capacity, not a promise that a learner's random sessions won't overlap.
function checkCoverage(bank, rows, forms) {
  const blueprint = mockBlueprintForBank(bank.key, bank.blueprintVersion);
  assert.ok(blueprint, 'Unsupported mock blueprint');
  assert.deepEqual(new Set(bank.modules), new Set(blueprint.map(area => area.module)));
  let pool = rows.map(r => ({ id: r.questionNum, module: r.module, isCalc: r.isCalc === 'yes', cognitiveLevel: r.cognitiveLevel }));
  for (let i = 0; i < forms; i++) {
    const selected = new Set(selectBlueprintQuestions(pool, blueprint, 100, () => 0.5).map(q => q.id));
    assert.equal(selected.size, 100);
    pool = pool.filter(q => !selected.has(q.id));
  }
}

export function assemble(selection) {
  const banks = assembleBanks(selection, live, 500, ['difficulty', 'cognitiveLevel', 'topic', 'tip']);
  const ids = new Set(previous.banks.flatMap(bank => bank.itemIds));
  const stems = new Set(previous.banks.flatMap(bank => bank.rows.map(r => pattern(r.question))));
  for (const bank of banks) {
    const { name, calculationsAt250 } = sources[bank.key];
    bank.blueprintVersion = 2025;
    bank.originalSha256 = sources[bank.key].originalSha256;
    bank.moduleTargets = Object.fromEntries(mockBlueprintForBank(bank.key, bank.blueprintVersion)
      .map(area => [area.module, area.total]));
    bank.calculations = calculationsAt250 + countMath(bank.rows);
    for (const [index, row] of bank.rows.entries()) {
      const id = bank.itemIds[index];
      assert.ok(id.startsWith(name + ':') && !ids.has(id), 'Wrong or repeated source ' + id);
      ids.add(id);
      const stem = pattern(row.question);
      assert.ok(stem && !stems.has(stem), 'Repeated prompt or numerical variant ' + id);
      stems.add(stem);
      checkItem(row, id);
    }
    checkCoverage(bank, bank.rows, 2);
  }
  const body = { releaseKey: RELEASE_KEY, previousPackageSha256: previous.packageSha256, total: 500, banks };
  return { ...body, packageSha256: digest(body) };
}

export function loadPackage() {
  const pin = JSON.parse(readFileSync(new URL('../content/us-class1-500/selection.json', import.meta.url), 'utf8'));
  const pkg = assemble(pin.selection);
  assert.equal(pkg.packageSha256, pin.packageSha256, 'Review changed sources or selection before release');
  return pkg;
}

// Normalize JSON formatting, field order and database IDs without hiding a
// changed answer, solution, topic, classification or question number.
function originalDigest(rows) {
  return digest([...rows].sort((a, b) => a.questionNum - b.questionNum).map(r => [
    r.questionNum, r.module, r.cognitiveLevel, r.isCalc, r.question, JSON.parse(r.options),
    r.correctIndex, r.explanation, r.steps ? JSON.parse(r.steps).map(s => [s.l, s.c]) : null, r.tip, r.topic,
  ]));
}

function fitsMock(r) {
  const steps = r.steps ? JSON.parse(r.steps) : [];
  return ['recall', 'application'].includes(r.cognitiveLevel) && ['yes', 'no'].includes(r.isCalc) &&
    r.question.length <= 20000 && r.explanation.length <= 30000 && (r.tip?.length ?? 0) <= 10000 &&
    (r.topic?.length ?? 0) <= 128 && (r.isCalc !== 'yes' || steps.length >= 3) && steps.length <= 50 &&
    steps.every(step => typeof step?.l === 'string' && typeof step?.c === 'string' &&
      step.l.trim() && step.c.trim() && step.l.length <= 1000 && step.c.length <= 20000);
}

function checkBaseline(bank, rows, info, receipts, previousReceipts) {
  const problems = validateBaseline(bank, rows, info, receipts);
  const fail = reason => problems.push(bank.key + ': ' + reason);
  const earlier = previous.banks.find(b => b.key === bank.key);
  const originals = rows.filter(r => r.questionNum <= bank.live);
  const byNumber = new Map(originals.map(r => [r.questionNum, r]));
  const logged = previousReceipts.filter(r => r.bankKey === bank.key);
  const byReceipt = new Map(logged.map(r => [r.questionNum, r]));
  if (logged.length !== earlier.added || !earlier.rows.every((item, i) => {
    const row = byNumber.get(item.questionNum);
    return row?.reviewStatus === 'approved' && digest(projectStored(row)) === digest(item) &&
      receiptMatches(byReceipt.get(item.questionNum), row, previous, earlier, i);
  })) fail('verify the 250 release and its original insert receipts first');
  if (info.blueprintVersion !== bank.blueprintVersion && (receipts.length || info.blueprintVersion !== 1))
    fail('unexpected mock blueprint version');
  try { assert.deepEqual(JSON.parse(info.moduleTargets), bank.moduleTargets); }
  catch { fail('displayed module weights differ from the scored mock'); }
  const priorStems = new Set(originals.map(r => pattern(r.question)));
  if (bank.rows.some(row => priorStems.has(pattern(row.question)))) fail('numerical variant of an existing prompt');
  const final = receipts.length ? rows : [...rows, ...bank.rows];
  if (countMath(final) !== bank.calculations) fail('calculation count differs from review');
  if (problems.length) return problems;
  if (!final.every(fitsMock)) return [bank.key + ': unclassified or unusable mock question'];
  const historical = originals.filter(r => r.questionNum <= earlier.live);
  if (historical.some(r => r.reviewStatus !== 'approved') || originalDigest(historical) !== bank.originalSha256)
    fail('original course content differs from the reviewed baseline');
  try { checkCoverage(bank, final, 4); } catch (error) { fail(error.message); }
  return problems;
}

export const { plan, publish, main } = insertOnlyRelease({
  state: 'US_CLASS1_500', RELEASE_KEY, ACTOR: 'echelon-ai-content-review:2026-12-26', loadPackage,
  validateBaseline: checkBaseline, previousReleaseKey: previous.releaseKey,
  verifyReceipts: true, requireExactModules: true,
});
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  main().catch(error => { console.error(error.message); process.exitCode = 1; });

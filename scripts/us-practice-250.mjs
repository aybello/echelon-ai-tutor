// Offline by default. No database import or connection until an explicit mode is supplied.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { digest, mapRow } from './lib/pennsylvaniaRelease.mjs';
import { insertOnlyRelease } from './lib/addendaRelease.mjs';

const RELEASE_KEY = 'us-practice-250-20261224';
const live = {
  'us-texas-class-d-water': 120,
  'us-class1-water': 200,
  'us-class1-water-dist': 198,
  'pa-wastewater-treatment-part1-general': 122,
};
const read = name => JSON.parse(readFileSync(new URL('../content/' + name, import.meta.url), 'utf8'));
const normalize = str => str.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export function assemble(selection) {
  assert.deepEqual(Object.keys(selection).sort(), Object.keys(live).sort());
  const cache = new Map();
  const banks = Object.entries(live).map(([key, count]) => {
    const ids = new Set(), stems = new Set();
    const rows = selection[key].map(([bank, num, module, changes = {}], i) => {
      assert.match(bank, /^[a-z0-9-]+$/);
      assert.ok(Number.isSafeInteger(num) && num > 0 && module.trim());
      if (!cache.has(bank)) cache.set(bank, read(`us-banks-v2/${bank}/questions/bank-500.json`));
      const src = cache.get(bank).find(r => r.questionNum === num);
      assert.ok(src && src.bankKey === bank && src.options[src.correctIndex] === src.correctAnswer, bank + ' #' + num);
      assert.ok(Object.keys(changes).every(k => ['options','question','explanation','steps'].includes(k)));
      const itemId = bank + ':' + num;
      assert.ok(!ids.has(itemId), itemId);
      ids.add(itemId);
      const row = { ...src, ...changes, bankKey: key, questionNum: count + i + 1, module };
      if (Array.isArray(row.steps)) row.steps = JSON.stringify(row.steps);
      // Use the destination scope in tutor and learner metadata. Keep the
      // actual draft reference for audit, including any cross-bank placement.
      if (key === 'us-texas-class-d-water') {
        assert.equal(bank, 'tx-water-c');
        assert.equal(module, src.module);
        row.topic = module;
        row.sourceTitle = 'TCEQ Public Water System Operators · Class D subject areas';
        row.sourceUrl = 'https://www.tceq.texas.gov/licensing/licenses/waterworksntk';
      }
      row.blueprintObjective = row.topic === module ? module : module + ' · ' + row.topic;
      row.sourceReference = 'Independent practice adapted from ' + itemId + '. Supporting topic reference only.';
      const stem = normalize(row.question);
      assert.ok(stem && !stems.has(stem), itemId);
      stems.add(stem);
      assert.equal(row.options.length, 4);
      assert.equal(new Set(row.options.map(s => s.trim().toLowerCase())).size, 4);
      assert.ok(row.options.every(s => s.trim()) && row.options[row.correctIndex] && row.explanation.trim().length >= 25, itemId);
      assert.ok(row.topic?.length <= 128 && row.sourceTitle?.length <= 255 && row.blueprintObjective.length <= 255, itemId);
      assert.ok(['yes','no'].includes(row.isCalc) && Number.isInteger(row.correctIndex));
      if (row.isCalc === 'yes') {
        const steps = JSON.parse(row.steps);
        assert.ok(steps.length >= 3 && steps.every(step => step.l?.trim() && step.c?.trim()), itemId);
        assert.equal(steps.at(-1).c, row.options[row.correctIndex], itemId);
      }
      return mapRow(row);
    });
    assert.equal(rows.length + count, 250, key);
    return { key, live: count, added: rows.length, total: 250, itemIds: [...ids], rows, modules: [...new Set(rows.map(row => row.module))] };
  });
  const body = { releaseKey: RELEASE_KEY, total: banks.reduce((n, b) => n + b.added, 0), banks };
  return { ...body, packageSha256: digest(body) };
}

export function loadPackage() {
  const { selection, packageSha256 } = read('us-practice-250/selection.json');
  const pkg = assemble(selection);
  assert.equal(pkg.packageSha256, packageSha256, 'Review changed sources or selection before release');
  return pkg;
}

// The quiz discards malformed choices, invalid steps and out-of-range keys.
// Check the combined pool both before insert and when reading the release back.
// Keep this in sync with readMockOptions and practiceRowEligible. The database
// rehearsal also runs the application parser on all 1,000 rows.
export function usablePracticeRow(row) {
  try {
    const choices = JSON.parse(row.options);
    if (!Array.isArray(choices) || choices.length !== 4 ||
        !choices.every(c => typeof c === 'string' && c.trim() && c.length <= 20_000) ||
        new Set(choices.map(c => c.trim())).size !== 4 ||
        !Number.isInteger(row.correctIndex) || row.correctIndex < 0 || row.correctIndex > 3 ||
        !row.question?.trim() || !row.explanation?.trim()) return false;
    if (row.steps && !Array.isArray(JSON.parse(row.steps))) return false;
    return true;
  } catch {
    return false;
  }
}

function validateBaseline(bank, rows, info, receipts) {
  const problems = [];
  const finalRows = receipts.length ? rows : rows.concat(bank.rows);
  const invalid = finalRows.filter(row => !usablePracticeRow(row) || !bank.modules.includes(row.module));
  if (invalid.length) {
    const positions = invalid.slice(0, 10).map(row => row.questionNum).join(', ');
    problems.push(bank.key + ': invalid practice items or modules at ' + positions);
  }
  if (finalRows.length !== 250 || new Set(finalRows.map(row => row.questionNum)).size !== 250)
    problems.push(bank.key + ': the final bank must contain 250 distinct positions');
  const expected = receipts.length ? bank.total : bank.live;
  const numbers = new Set(rows.map(row => row.questionNum));
  if (Number(info.totalQuestions) !== expected || !Array.from({ length: expected }, (_, i) => numbers.has(i + 1)).every(Boolean))
    problems.push(bank.key + ': reconcile visible totals and numbering');
  if (rows.some(row => !['approved', 'unreviewed'].includes(row.reviewStatus)))
    problems.push(bank.key + ': hidden rows must not count as available practice');
  const stems = new Set(rows.map(row => normalize(row.question)));
  if (stems.size !== rows.length || (!receipts.length && bank.rows.some(row => stems.has(normalize(row.question)))))
    problems.push(bank.key + ': duplicate practice prompt');
  if (receipts.length) {
    const byNumber = new Map(rows.map(row => [row.questionNum, row.id]));
    const logged = new Map(receipts.filter(r => r.bankKey === bank.key).map(r => [r.questionNum, r.questionId]));
    if (bank.rows.some(r => !logged.has(r.questionNum) || logged.get(r.questionNum) !== byNumber.get(r.questionNum)))
      problems.push(bank.key + ': missing or mismatched insert receipts');
  }
  return problems;
}

export const { plan, publish, main } = insertOnlyRelease({
  state: 'US_PRACTICE_250', RELEASE_KEY, ACTOR: 'echelon-ai-content-review:2026-12-24', loadPackage, validateBaseline,
});
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  main().catch(error => { console.error(error.message); process.exitCode = 1; });

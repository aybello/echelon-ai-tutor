// These banks have their own 250-question originals, independent of the
// four-bank addendum. Validate the source and the actual learner copy.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tsImport } from 'tsx/esm/api';
import { requiredRows } from '../us-practice-import.mjs';
import { digest } from './pennsylvaniaRelease.mjs';
import { insertOnlyRelease } from './addendaRelease.mjs';
import { assembleBanks, validateBaseline } from '../us-practice-250.mjs';
import { checkItem, fitsMock, originalDigest, pattern } from './usPracticeExpansion.mjs';

const { reviewedExamRow } = await tsImport('../../server/examFormatClarifications.ts', import.meta.url);
const displayed = rows => rows.map(r => reviewedExamRow(r.bankKey, r.questionNum, r));
const fingerprint = rows => digest([originalDigest(rows), [...rows].sort((a,b) => a.questionNum - b.questionNum).map(r => r.difficulty)]);

function check(bank, rows, info, receipts) {
  const problems = validateBaseline(bank, rows, info, receipts);
  if (problems.length) return problems;
  const old = rows.filter(r => r.questionNum <= bank.live);
  if (old.some(r => r.reviewStatus !== 'approved') || fingerprint(old) !== bank.originalSha256 ||
      fingerprint(displayed(old)) !== bank.displaySha256)
    problems.push(bank.key + ': original or learner content changed');
  if (info.blueprintVersion !== bank.expectedBlueprintVersion || info.moduleTargets != null ||
      info.minCalcPerMock != null || info.recallTargetPct != null)
    problems.push(bank.key + ': unexpected mock profile');
  const combined = displayed(receipts.length ? rows : rows.concat(bank.rows));
  if (!combined.every(fitsMock) || combined.filter(r => r.isCalc === 'yes').length !== bank.calculations)
    problems.push(bank.key + ': unusable mock item or calculation mix');
  return problems;
}

// Each pair owns its release key, confirmation settings, digest and receipts.
// Pre-existing corrections must be present before adding any questions.
export function independentExpansion({ state, folder, specs, priorPackages = [] }) {
  const RELEASE_KEY = folder + '-20261226';
  const counts = Object.fromEntries(Object.keys(specs).map(key => [key, 250]));
  const read = path => JSON.parse(readFileSync(new URL('../../content/' + path, import.meta.url), 'utf8'));

  function originalRows(key) {
    assert(Object.hasOwn(specs, key));
    const baseline = read('us-banks/' + key + '/questions/bank-250.json')
      .map(q => ({ ...q, steps: Array.isArray(q.steps) ? JSON.stringify(q.steps) : q.steps }));
    return requiredRows({ key, baseline });
  }

  function assemble(selection) {
    const banks = assembleBanks(selection, counts, 500, ['difficulty', 'cognitiveLevel', 'topic', 'tip']);
    const prior = banks.flatMap(b => originalRows(b.key));
    const prompts = new Set([...prior, ...displayed(prior)].map(q => pattern(q.question)));
    const used = new Set();
    for (const name of priorPackages) {
      const { selection } = read(name + '/selection.json');
      for (const [key, num] of Object.values(selection).flat()) used.add(key + ':' + num);
    }
    for (const bank of banks) {
      const { modules, addedMath, sources } = specs[bank.key];
      const old = prior.filter(q => q.bankKey === bank.key);
      assert.equal(old.length, 250);
      assert.equal(bank.modules.length, modules);
      assert.deepEqual(new Set(bank.modules), new Set(old.map(q => q.module)));
      bank.originalSha256 = fingerprint(old);
      bank.displaySha256 = fingerprint(displayed(old));
      bank.calculations = 150;
      bank.expectedBlueprintVersion = 1;
      assert.equal(bank.rows.filter(q => q.isCalc === 'yes').length, addedMath);
      assert.equal(old.filter(q => q.isCalc === 'yes').length + addedMath, bank.calculations);
      for (const [i, item] of bank.rows.entries()) {
        const id = bank.itemIds[i];
        assert.ok(sources.includes(id.split(':')[0]) && !used.has(id), 'Incorrect or repeated source ' + id);
        used.add(id);
        const stem = pattern(item.question);
        assert.ok(stem && !prompts.has(stem), 'Repeated or numerical variant ' + id);
        prompts.add(stem);
        checkItem(item, id);
      }
      const combined = displayed(old.concat(bank.rows));
      assert.ok(combined.every(fitsMock), bank.key + ' unusable mock item');
    }
    const body = { releaseKey: RELEASE_KEY, total: banks.length * 250, banks };
    return { ...body, packageSha256: digest(body) };
  }
  function loadPackage() {
    const pin = read(folder + '/selection.json');
    const pkg = assemble(pin.selection);
    assert.equal(pkg.packageSha256, pin.packageSha256, 'Reconcile changed sources or learner corrections');
    return pkg;
  }
  const { plan, publish, main } = insertOnlyRelease({
    state, RELEASE_KEY, ACTOR: 'echelon-ai-content-review:2026-12-26', loadPackage,
    validateBaseline: check, verifyReceipts: true, requireExactModules: true,
  });
  return { originalRows, assemble, loadPackage, plan, publish, main };
}

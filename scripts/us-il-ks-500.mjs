// These banks have their own 250-question originals, independent of the
// four-bank addendum. Validate the source and the actual learner copy.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tsImport } from 'tsx/esm/api';
import { digest, mapRow } from './lib/pennsylvaniaRelease.mjs';
import { insertOnlyRelease } from './lib/addendaRelease.mjs';
import { assembleBanks, validateBaseline } from './us-practice-250.mjs';
import { checkItem, fitsMock, originalDigest, pattern } from './lib/usPracticeExpansion.mjs';

const { reviewedExamRow } = await tsImport('../server/examFormatClarifications.ts', import.meta.url);
const RELEASE_KEY = 'us-il-ks-500-20261226';
const counts = { 'il-water-supply': 250, 'ks-water-supply': 250 };
const displayed = rows => rows.map(r => reviewedExamRow(r.bankKey, r.questionNum, r));
const fingerprint = rows => digest([originalDigest(rows), [...rows].sort((a,b) => a.questionNum - b.questionNum).map(r => r.difficulty)]);

export function originalRows(key) {
  assert(Object.hasOwn(counts, key));
  return JSON.parse(readFileSync(new URL('../content/us-banks/' + key + '/questions/bank-250.json', import.meta.url), 'utf8'))
    .map(q => mapRow({ ...q, steps: Array.isArray(q.steps) ? JSON.stringify(q.steps) : q.steps }));
}

export function assemble(selection) {
  const banks = assembleBanks(selection, counts, 500, ['difficulty', 'cognitiveLevel', 'topic', 'tip']);
  const prior = banks.flatMap(b => originalRows(b.key));
  const prompts = new Set([...prior, ...displayed(prior)].map(q => pattern(q.question)));
  for (const bank of banks) {
    const old = prior.filter(q => q.bankKey === bank.key);
    assert.equal(old.length, 250);
    assert.equal(bank.modules.length, 12);
    assert.deepEqual(new Set(bank.modules), new Set(old.map(q => q.module)));
    bank.originalSha256 = fingerprint(old);
    bank.displaySha256 = fingerprint(displayed(old));
    bank.calculations = 150;
    bank.expectedBlueprintVersion = 1;
    assert.equal(bank.rows.filter(q => q.isCalc === 'yes').length, 92);
    for (const [i, item] of bank.rows.entries()) {
      const id = bank.itemIds[i];
      assert.ok(id.startsWith(bank.key + ':'), 'Incorrect state source ' + id);
      const stem = pattern(item.question);
      assert.ok(stem && !prompts.has(stem), 'Repeated or numerical variant ' + id);
      prompts.add(stem);
      checkItem(item, id);
    }
  }
  const body = { releaseKey: RELEASE_KEY, total: 500, banks };
  return { ...body, packageSha256: digest(body) };
}
export function loadPackage() {
  const pin = JSON.parse(readFileSync(new URL('../content/us-il-ks-500/selection.json', import.meta.url), 'utf8'));
  const pkg = assemble(pin.selection);
  assert.equal(pkg.packageSha256, pin.packageSha256, 'Reconcile changed sources or learner corrections');
  return pkg;
}
function check(bank, rows, info, receipts) {
  const problems = validateBaseline(bank, rows, info, receipts);
  if (problems.length) return problems;
  const old = rows.filter(r => r.questionNum <= bank.live);
  if (old.some(r => r.reviewStatus !== 'approved') || fingerprint(old) !== bank.originalSha256 ||
      fingerprint(displayed(old)) !== bank.displaySha256)
    problems.push(bank.key + ': original or learner content changed');
  if (info.blueprintVersion !== bank.expectedBlueprintVersion || info.moduleTargets != null)
    problems.push(bank.key + ': unexpected mock profile');
  const combined = displayed(receipts.length ? rows : rows.concat(bank.rows));
  if (!combined.every(fitsMock) || combined.filter(r => r.isCalc === 'yes').length !== bank.calculations)
    problems.push(bank.key + ': unusable mock item or calculation mix');
  return problems;
}
export const { plan, publish, main } = insertOnlyRelease({
  state: 'US_IL_KS_500', RELEASE_KEY, ACTOR: 'echelon-ai-content-review:2026-12-26', loadPackage,
  validateBaseline: check, verifyReceipts: true, requireExactModules: true,
});
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  main().catch(error => { console.error(error.message); process.exitCode = 1; });

// Independent of the Class I 500 transaction. Only the exact intermediate
// Texas and Pennsylvania 250 releases can supply the baseline here.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tsImport } from 'tsx/esm/api';
import { insertOnlyRelease } from './lib/addendaRelease.mjs';
import { previous, assembleExpansion, checkBlueprint, checkExpansion, originalDigest } from './lib/usPracticeExpansion.mjs';

const { paWastewaterBankTargets, paForms } = await tsImport('../shared/pennsylvaniaSession.ts', import.meta.url);
const { reviewedCentralItem } = await tsImport('../server/centralCourseReview.ts', import.meta.url);
const { TEXAS_CLASS_D_WATER_COURSE_KEY: texas, TEXAS_CLASS_D_WATER_MOCK_QUESTIONS: texasCount } =
  await tsImport('../shared/texasClassD.ts', import.meta.url);
const RELEASE_KEY = 'us-texas-pa-500-20261226';
const sources = {
  [texas]: {
    name: 'tx-water-c', calculationsAt250: 33,
    originalSha256: '0a4970762b5f1053887ff3e4db180742570d713325e55e54fc45a0b12e532e73',
    displaySha256: '51aa60eaace27ae8d134aa4a427c370b4994dde51a9d83c9b13f1978df73ceff',
  },
  [paForms.wastewater.course]: {
    name: paForms.wastewater.course, calculationsAt250: 61,
    originalSha256: '0de3ef817be8f0428366675721a60707d3f91f0b64686ad8210f06e26c3ee4d4',
    displaySha256: '92bc03ff600ba1d560e2fb9ae5d1a014483b014e052d8c7777a75bc93a3a362c',
  },
};

function checkPennsylvania(bank, rows, forms) {
  // Safety and certification supplements are added by the session router,
  // excluded from the practice inventory, and may repeat across sittings.
  assert.deepEqual(new Set(bank.modules), new Set(Object.keys(paWastewaterBankTargets)));
  assert.equal(Object.values(paWastewaterBankTargets).reduce((a, b) => a + b, 0) + 8, paForms.wastewater.count);
  for (const [module, quota] of Object.entries(paWastewaterBankTargets))
    assert.ok(rows.filter(r => r.module === module).length >= forms * quota, 'Insufficient Part I coverage for ' + module);
}

export function assemble(selection) {
  return assembleExpansion(selection, RELEASE_KEY, sources, (bank, source) => {
    bank.originalSha256 = source.originalSha256;
    bank.displaySha256 = source.displaySha256;
    // Preserve both existing metadata versions. Only the Class I course
    // release writes a new blueprint version.
    bank.expectedBlueprintVersion = 1;
    if (bank.key === texas) checkBlueprint(bank, bank.rows, 3, 1, texasCount);
    else checkPennsylvania(bank, bank.rows, 2);
  });
}

export function loadPackage() {
  const pin = JSON.parse(readFileSync(new URL('../content/us-texas-pa-500/selection.json', import.meta.url), 'utf8'));
  const pkg = assemble(pin.selection);
  assert.equal(pkg.packageSha256, pin.packageSha256, 'Review changed sources or selection before release');
  return pkg;
}

function checkCourse(bank, final, info, receipts, historical) {
  if (info.blueprintVersion !== bank.expectedBlueprintVersion) throw Error('unexpected mock blueprint version');
  const displayed = historical.map(row => reviewedCentralItem(bank.key, row.questionNum, row));
  if (originalDigest(displayed) !== bank.displaySha256) throw Error('learner-facing revisions differ from review');
  if (bank.key === texas) checkBlueprint(bank, final, 8, 1, texasCount);
  else checkPennsylvania(bank, final, 6);
}

export const { plan, publish, main } = insertOnlyRelease({
  state: 'US_TEXAS_PA_500', RELEASE_KEY, ACTOR: 'echelon-ai-content-review:2026-12-26', loadPackage,
  validateBaseline: (...args) => checkExpansion(...args, checkCourse),
  previousReleaseKey: previous.releaseKey, verifyReceipts: true, requireExactModules: true,
});
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  main().catch(error => { console.error(error.message); process.exitCode = 1; });

// Offline by default. Verify the earlier release in the same transaction as
// these inserts. A bank of 250 unrelated rows must never pass the preflight.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tsImport } from 'tsx/esm/api';
import { insertOnlyRelease } from './lib/addendaRelease.mjs';
import { previous, assembleExpansion, checkBlueprint, checkExpansion } from './lib/usPracticeExpansion.mjs';

const { mockBlueprintForBank } = await tsImport('../server/mockBlueprint.ts', import.meta.url);
const RELEASE_KEY = 'us-class1-water-500-20261226';
const sources = {
  'us-class1-water': { name: 'abc-water-treatment', calculationsAt250: 28,
    originalSha256: 'e3b7839c384907c10b808cd697ad613b4e76e36fb353e7f0d4fa7e685177d3c4' },
  'us-class1-water-dist': { name: 'abc-water-distribution', calculationsAt250: 24,
    originalSha256: 'dead699070a0586dc486cb27f6484eb52c6fadfb2f58da6eabf815e94eb935eb' },
};

export function assemble(selection) {
  return assembleExpansion(selection, RELEASE_KEY, sources, (bank, source) => {
    bank.blueprintVersion = 2025;
    bank.originalSha256 = source.originalSha256;
    bank.moduleTargets = Object.fromEntries(mockBlueprintForBank(bank.key, bank.blueprintVersion)
      .map(area => [area.module, area.total]));
    checkBlueprint(bank, bank.rows, 2, bank.blueprintVersion, 100);
  });
}

export function loadPackage() {
  const pin = JSON.parse(readFileSync(new URL('../content/us-class1-500/selection.json', import.meta.url), 'utf8'));
  const pkg = assemble(pin.selection);
  assert.equal(pkg.packageSha256, pin.packageSha256, 'Review changed sources or selection before release');
  return pkg;
}

function checkCourse(bank, final, info, receipts) {
  if (info.blueprintVersion !== bank.blueprintVersion && (receipts.length || info.blueprintVersion !== 1))
    throw Error('unexpected mock blueprint version');
  try { assert.deepEqual(JSON.parse(info.moduleTargets), bank.moduleTargets); }
  catch { throw Error('displayed module weights differ from the scored mock'); }
  checkBlueprint(bank, final, 4, bank.blueprintVersion, 100);
}

export const { plan, publish, main } = insertOnlyRelease({
  state: 'US_CLASS1_500', RELEASE_KEY, ACTOR: 'echelon-ai-content-review:2026-12-26', loadPackage,
  validateBaseline: (...args) => checkExpansion(...args, checkCourse),
  previousReleaseKey: previous.releaseKey,
  verifyReceipts: true, requireExactModules: true,
});
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  main().catch(error => { console.error(error.message); process.exitCode = 1; });

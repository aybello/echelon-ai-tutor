// Read-only verification for the deployed four-course release. Only public
// procedures are queried. Database receipt verification remains a separate check.
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadPackage } from './us-practice-250.mjs';

async function readPublic(route, input) {
  const url = new URL('/api/trpc/' + route, 'https://echelonpass.com');
  if (input) url.searchParams.set('input', JSON.stringify({ json: input }));
  const res = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(20_000), cache: 'no-store' });
  if (!res.ok) throw new Error(route + ' HTTP ' + res.status);
  const body = await res.json();
  if (body.error || !body.result?.data) throw new Error(route + ' unavailable');
  return body.result.data.json;
}

export async function verifyPublic(read = readPublic, pkg = loadPackage()) {
  const { products } = await read('stripe.getCommercialAvailability');
  const results = [];
  for (const { key, total, modules, expectedBlueprintVersion, blueprintVersion = expectedBlueprintVersion, calculations, moduleTargets } of pkg.banks) {
    const [meta, inventory, notes] = await Promise.all([
      read('quiz.getBankMeta', { bankKey: key }),
      read('quiz.getCourseInventory', { courseKey: key }),
      read('quiz.getModuleOverviews', { bankKey: key }),
    ]);
    const listed = products.filter(item => item.key === key);
    const counts = [listed[0]?.questionCount, meta?.totalQuestions, inventory?.totalQuestions];
    const missingNotes = modules.filter(m => !notes?.[m]?.title);
    const problems = [];
    if (listed.length !== 1 || meta?.bankKey !== key || inventory?.courseKey !== key)
      problems.push('catalog or bank identity');
    if (counts.some(n => n !== total)) problems.push('catalog, bank or inventory count');
    if (!Number.isInteger(inventory?.calculationQuestions) || inventory.calculationQuestions <= 0 ||
        !Number.isInteger(inventory?.conceptualCards) || inventory.conceptualCards <= 0 ||
        inventory.conceptualCards + inventory.calculationQuestions !== total)
      problems.push('practice breakdown');
    if (inventory?.mockQuestions !== (key === 'us-texas-class-d-water' ? 60 : 100))
      problems.push('default mock length');
    if (!Array.isArray(meta?.modules) || meta.modules.length !== modules.length ||
        modules.some(m => !meta.modules.includes(m))) problems.push('module list');
    if (blueprintVersion !== undefined && meta?.blueprintVersion !== blueprintVersion)
      problems.push('mock blueprint version');
    // Texas uses version 1 too, but retains its own valid weights.
    if (['il-water-supply', 'ks-water-supply', 'mn-water-supply', 'abc-water-distribution'].includes(key) &&
        (meta?.moduleTargets != null || meta?.minCalcPerMock != null || meta?.recallTargetPct != null))
      problems.push('unexpected mock constraints');
    if (moduleTargets && (!meta?.moduleTargets || Object.keys(meta.moduleTargets).length !== modules.length ||
        modules.some(m => moduleTargets[m] !== meta.moduleTargets[m])))
      problems.push('mock module weights');
    if (calculations !== undefined && inventory?.calculationQuestions !== calculations)
      problems.push('calculation count');
    if (missingNotes.length) problems.push('missing topic notes');
    results.push({ key, catalog: counts[0], bank: counts[1], inventory: counts[2],
      mock: inventory?.mockQuestions, missingNotes: missingNotes.length, problems });
  }
  return { ok: results.every(r => !r.problems.length), checkedAt: new Date().toISOString(), results };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  verifyPublic().then(result => {
    console.log(JSON.stringify(result, null, 2));
    if (!result.ok) process.exitCode = 1;
  }).catch(error => { console.error(error.message); process.exitCode = 1; });
}

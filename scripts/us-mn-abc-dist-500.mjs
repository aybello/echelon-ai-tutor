// Offline by default. Database modes require an explicit argument.
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { independentExpansion } from './lib/usIndependentExpansion.mjs';

export const { originalRows, assemble, loadPackage, plan, publish, main } = independentExpansion({
  state: 'US_MN_ABC_DIST_500',
  folder: 'us-mn-abc-dist-500',
  priorPackages: ['us-practice-250', 'us-class1-500', 'us-texas-pa-500', 'us-il-ks-500'],
  specs: {
    'mn-water-supply': { modules: 12, addedMath: 92, sources: ['mn-water-supply'] },
    'abc-water-distribution': { modules: 10, addedMath: 100, sources: ['abc-water-distribution', 'oh-water-distribution'] },
  },
});

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  main().catch(error => { console.error(error.message); process.exitCode = 1; });

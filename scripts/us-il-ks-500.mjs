// Offline by default. Database modes require an explicit argument.
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { independentExpansion } from './lib/usIndependentExpansion.mjs';

export const { originalRows, assemble, loadPackage, plan, publish, main } = independentExpansion({
  state: 'US_IL_KS_500',
  folder: 'us-il-ks-500',
  specs: {
    'il-water-supply': { modules: 12, addedMath: 92, sources: ['il-water-supply'] },
    'ks-water-supply': { modules: 12, addedMath: 92, sources: ['ks-water-supply'] },
  },
});

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  main().catch(error => { console.error(error.message); process.exitCode = 1; });

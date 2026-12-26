// Public read-only check. Run after both database releases and a cache refresh.
import { loadPackage } from './us-texas-pa-500.mjs';
import { verifyPublic } from './verify-us-practice-250.mjs';

try {
  const result = await verifyPublic(undefined, loadPackage());
  console.log(JSON.stringify(result, null, 2));
  if (!result.ok) process.exitCode = 1;
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

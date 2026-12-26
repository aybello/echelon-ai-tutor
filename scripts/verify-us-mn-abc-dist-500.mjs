// Public read-only check. Run after the Minnesota and multi-state distribution release and a cache refresh.
import { loadPackage } from './us-mn-abc-dist-500.mjs';
import { verifyPublic } from './verify-us-practice-250.mjs';

try {
  const result = await verifyPublic(undefined, loadPackage());
  console.log(JSON.stringify(result, null, 2));
  if (!result.ok) process.exitCode = 1;
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import safety from "../test-safety.cjs";

safety.assertPreloaded();
const journeys = JSON.parse(readFileSync(new URL("./journeys.json", import.meta.url), "utf8"));
const files = [...new Set(journeys.map(([, file]) => file))];
const pattern = journeys.map(([, , name]) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
const folder = mkdtempSync(join(tmpdir(), "echelon-recovery-"));
const report = join(folder, "results.json");
try {
  const run = spawnSync(process.execPath, [
    "--require", "./scripts/test-safety.cjs", "./node_modules/vitest/vitest.mjs", "run",
    "--minWorkers", "1", "--maxWorkers", "1", ...files, "-t", pattern,
    "--reporter=default", "--reporter=json", "--outputFile.json=" + report,
  ], {
    stdio: "inherit",
    env: { ...process.env, NODE_ENV: "test", JWT_SECRET: "test-only-not-for-production",
      STRIPE_SECRET_KEY: "sk_test_ci_placeholder" },
  });
  if (run.error) throw run.error;
  if (run.status !== 0) throw new Error("Recovery tests failed or were interrupted");
  const { testResults } = JSON.parse(readFileSync(report, "utf8"));
  const missed = journeys.filter(([, file, name]) => {
    const checks = testResults.filter(result => resolve(result.name) === resolve(file))
      .flatMap(result => result.assertionResults).filter(test => test.fullName.includes(name));
    return !checks.length || checks.some(test => test.status !== "passed");
  });
  if (missed.length || !journeys.length) {
    throw new Error("Missing or skipped recovery checks " + JSON.stringify(missed));
  }
  console.log("Verified recovery for " + journeys.length + " required scenarios.");
} finally {
  rmSync(folder, { recursive: true, force: true });
}

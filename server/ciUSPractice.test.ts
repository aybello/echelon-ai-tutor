import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("runs the standalone US practice suites in the required checks job without database access", () => {
  // Vitest cannot discover these node:test suites. Check the executable command,
  // not references in comments or the separate us-launch subdirectory.
  const workflow = readFileSync(new URL("../.github/workflows/quality.yml", import.meta.url), "utf8");
  const checks = workflow.split("\n  checks:\n")[1].split(/\n  [\w-]+:\n/)[0];
  const steps = checks.split("\n      - ").filter(step => step.includes("scripts/us-practice-reconciliation.test.mjs"));
  expect(steps).toHaveLength(1);
  const step = steps[0];
  expect(step).not.toMatch(/^        (if|continue-on-error):|\|\|/m);
  const script = step.split("        run: |\n")[1].trim().replace(/\\\n\s*/g, " ");
  expect(script).toMatch(/^set -euo pipefail\n/);
  expect(script).toContain("total >= 20 && passed == total");
  const command = script.split("\n")[1].split(" | ")[0].trim();
  expect(command.split(/\s+/)).toEqual([
    "env", "-i", 'PATH="$PATH"', "HOME=/tmp", "NODE_ENV=test",
    "node", "--require", "./scripts/test-safety.cjs", "--test", "--test-reporter=tap",
    "scripts/us-bank.test.mjs", "scripts/us-course-quality.test.mjs",
    "scripts/us-practice-extensions.test.mjs", "scripts/us-practice-reconciliation.test.mjs",
    "2>&1",
  ]);
});

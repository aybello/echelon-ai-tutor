import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const workflow = readFileSync(new URL("../.github/workflows/quality.yml", import.meta.url), "utf8");

const jobs = workflow.slice(workflow.indexOf("\njobs:\n")).split(/\n(?=  [\w-]+:\n)/).slice(1);
function job(name: string) {
  const found = jobs.filter(section => section.startsWith("  " + name + ":\n"));
  expect(found).toHaveLength(1);
  return found[0];
}

describe("Release test coverage", () => {
  it("keeps excluded MySQL and integration files in a runnable job", () => {
    const excluded = ["server", "shared", "client"].flatMap(root =>
      readdirSync(new URL("../" + root, import.meta.url), { recursive: true, encoding: "utf8" })
        .map(file => root + "/" + file.replaceAll("\\", "/"))
    ).filter(file => /(?:\.integration\.test|[./]mysql\.test)\.ts$/.test(file));
    const commands = ["engine", "database", "browser"]
      .flatMap(name => job(name).split(/\n      - /))
      .map(step => step.split(/\n        (?:env|if|with):/)[0].replace(/^\s*#.*$/gm, ""))
      .filter(step => step.includes("vitest.mjs run"))
      .map(step => step.split(/\s+/));
    expect(excluded.length).toBeGreaterThan(0);
    expect(excluded.filter(file => !commands.some(argv =>
      argv.some((arg, index) => arg === file && argv[index - 1] !== "--exclude")
    ))).toEqual([]);
  });

  it("enables real receipt, recovery and delayed follow-up tests against the disposable database", () => {
    const steps = job("database").split(/\n      - /);
    for (const [file, optIn] of [
      ["server/stripe/operatorReceipt.test.ts", ""],
      ["server/teams/flexPaymentRecovery.integration.test.ts", ""],
      ["server/practiceAttemptStore.mysql.test.ts", "PRACTICE_MYSQL_TEST_DB=1"],
      ["server/jobs/examCatchup.integration.test.ts", "ECHELON_RUN_ISOLATED_INTEGRATION_TESTS=true"],
    ]) {
      const step = steps.find(block => block.split(/\s+/).includes(file));
      expect(step, file).toContain("node --require ./scripts/test-safety.cjs ./node_modules/vitest/vitest.mjs run");
      expect(step).toContain("CI=1");
      expect(step).toContain("--no-file-parallelism");
      expect(step).toContain("AUDIT_INTEGRATION_TEST_DB=1");
      expect(step).toContain("DATABASE_URL=mysql://root:root@127.0.0.1:3306/echelon_ci");
      expect(step).toContain("ECHELON_TEST_DATABASE=I_UNDERSTAND_THIS_IS_A_DISPOSABLE_LOCAL_DATABASE");
      if (optIn) expect(step).toContain(optIn);
    }
  });
});

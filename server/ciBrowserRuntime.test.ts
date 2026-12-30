import { checkRecoveryFile, recoveryReporter } from "../scripts/recovery/ciRecovery";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const workflow = readFileSync(new URL("../.github/workflows/quality.yml", import.meta.url), "utf8");

const jobs = workflow.slice(workflow.indexOf("\njobs:\n")).split(/\n(?=  [\w-]+:\n)/).slice(1);
function job(name: string) {
  const found = jobs.filter(section => section.startsWith("  " + name + ":\n"));
  expect(found).toHaveLength(1);
  return found[0];
}

describe("Quality Gate dependencies", () => {
  it("requires success from every independent job, including the entire unit matrix", () => {
    const dependencies = jobs.map(section => section.split(":")[0].trim()).filter(name => name !== "validate");
    expect(dependencies.sort()).toEqual(["browser", "checks", "database", "engine", "preview", "unit"]);
    const gate = job("validate");
    expect(gate.match(/^    needs: \[(.*)\]$/m)?.[1].split(", ").sort()).toEqual(dependencies);
    expect(gate).toContain("    if: always()");
    expect(gate).toContain("RESULTS: ${{ toJSON(needs) }}");
    expect(gate).toContain('length == ' + dependencies.length + ' and all(.[]; .result == "success")');
    expect(workflow).not.toMatch(/^\s*continue-on-error:/m);
    for (const name of dependencies) expect(job(name)).not.toMatch(/^    (?:if|needs):/m);
  });

  it("starts independent MySQL services and loads a fresh baseline before dependent tests", () => {
    expect(job("checks")).toContain("mysql: &mysql");
    for (const name of ["database", "browser"]) {
      expect(job(name)).toContain("mysql: *mysql");
      expect(job(name)).toContain("env: *database-env");
    }
    expect(job("database")).toMatch(/- &baseline[\s\S]*?db:verify-schema --strict[\s\S]*?db:reset-forward-rehearsal/);
    expect(job("browser")).toMatch(/mailpit:[\s\S]*?- \*baseline[\s\S]*?Seed the Teams Course Pass browser journey/);
  });

  it("requires the real practice receipt retry suite on the disposable MySQL service", () => {
    const phases = job("database").split(/\n(?= {6}- )/)
      .filter(phase => phase.startsWith("      - name: Database-backed practice receipt retries\n"));
    expect(phases).toHaveLength(1);
    const phase = phases[0];
    expect(phase).toContain('env -i PATH="$PATH" HOME=/tmp CI=1 NODE_ENV=test');
    expect(phase).toContain("ECHELON_TEST_DATABASE=I_UNDERSTAND_THIS_IS_A_DISPOSABLE_LOCAL_DATABASE");
    expect(phase).toContain("DATABASE_URL=mysql://root:root@127.0.0.1:3306/echelon_ci");
    expect(phase).toContain("AUDIT_INTEGRATION_TEST_DB=1 PRACTICE_MYSQL_TEST_DB=1");
    expect(phase).toContain("node --require ./scripts/test-safety.cjs ./node_modules/vitest/vitest.mjs run");
    expect(phase).toContain("--maxWorkers 1 --minWorkers 1 --no-file-parallelism");
    expect(phase).toContain("server/practiceAttemptStore.mysql.test.ts");
    expect(phase).not.toMatch(/continue-on-error|if:|\|\||--(?:testNamePattern|exclude|passWithNoTests)/);
  });
});

describe("CI browser runtime prerequisites", () => {
  it("installs pinned Chromium in every runner that uses it", () => {
    const install = "run: pnpm exec playwright install --with-deps chromium";
    expect(workflow.split(install)).toHaveLength(2);
    expect(job("unit")).toMatch(/- &chromium\n        name: .+\n        run: pnpm exec playwright install --with-deps chromium\n      - name: Deterministic unit and acceptance tests/);
    expect(job("browser")).toMatch(/- \*chromium[\s\S]*?- &build[\s\S]*?Browser-test public Jobs/);
    expect(job("preview")).toMatch(/- \*chromium[\s\S]*?- \*build[\s\S]*?Verify offline audit safety[\s\S]*?Browser-test the approved workspaces/);
  });

  it("keeps failure evidence on both isolated browser runners", () => {
    for (const [name, artifact] of [["browser", "teams-course-pass-browser-evidence"], ["preview", "ui-preview-browser-evidence"]]) {
      const upload = job(name).split("        if: always()\n        uses: actions/upload-artifact@")[1];
      expect(upload).toContain("name: " + artifact);
      expect(upload).toContain("test-results");
    }
  });

  it("does not bypass the recovery browser test to make CI green", () => {
    const phase = job("unit");
    expect(phase).toMatch(/run: >-\s+node --require \.\/scripts\/test-safety\.cjs \.\/node_modules\/vitest\/vitest\.mjs run(?:\s|$)/);
    expect(phase).not.toContain("--exclude client/src/lib/practiceSaveRecovery.browser.test.ts");
    expect(phase).not.toContain("continue-on-error");
  });

  it("keeps the interruption register in the unit, database and browser gates", () => {
    const read = (file: string) => readFileSync(new URL("../" + file, import.meta.url), "utf8");
    const journeys: [number, string, string][] = JSON.parse(read("scripts/recovery/journeys.json"));
    expect(journeys.length).toBeGreaterThanOrEqual(42);
    expect(read("vitest.config.ts")).toContain('process.env.GITHUB_JOB === "unit"');
    expect(read("vitest.config.ts")).toContain('reporters: ["default", recoveryReporter()]');
    expect(job("unit")).toContain("--shard=${{ matrix.shard }}");
    expect(journeys.map(([id]) => id)).toEqual(journeys.map((_, i) => i + 1));
    const unit = job("unit");
    for (const [, file, title] of journeys) {
      expect(file).toMatch(/^(client|server|shared)\/.+\.test\.ts$/);
      expect(file).not.toMatch(/\.(integration|mysql)\.test\.ts$/);
      expect(unit).not.toContain("--exclude " + file);
      expect(title.trim().length).toBeGreaterThan(0);
      expect(read(file)).toContain(title);
    }
    expect(JSON.parse(read("package.json")).scripts["test:recovery"]).toBe(
      "node --require ./scripts/test-safety.cjs scripts/recovery/checkJourneys.mjs"
    );
    const databaseSteps = job("database").split(/\n(?= {6}- )/);
    for (const [name, flag] of [
      ["practicePaging", "LEARNER_INTEGRATION_TEST_DB"],
      ["trainingRouter", "ECHELON_RUN_ISOLATED_INTEGRATION_TESTS"],
      ["teamFlexLifecycle", "ECHELON_RUN_ISOLATED_INTEGRATION_TESTS"],
      ["learnerReliability", "LEARNER_INTEGRATION_TEST_DB"],
      ["ceuLearning", "CEU_INTEGRATION_TEST_DB"],
      ["stripe/paymentInvariant", "AUDIT_INTEGRATION_TEST_DB"],
    ]) {
      const step = databaseSteps.find(part => part.includes("server/" + name + ".integration.test.ts"));
      expect(step, name).toContain(flag + (flag.startsWith("ECHELON_") ? ': "true"' : ': "1"'));
    }
    for (const [spec, title] of [
      ["quiz-screen-fit", "practice recovery resumes after reload"],
      ["quiz-screen-fit", "paid practice recovery keeps a pending answer"],
      ["purchase-confirmation", "checkout return queues one status retry"],
      ["purchase-confirmation", "checkout return verifies the original session"],
    ]) {
      const path = "e2e/" + spec + ".spec.ts";
      expect(job("browser")).toContain(path);
      expect(read(path)).toContain(title);
    }
  });

  it("rejects an excluded file, a renamed case and a skipped parameter in a recovery shard", () => {
    const file = "client/src/pages/RecruitmentAssessment.recovery.test.ts";
    const name = "restores the question after tab suspension";
    const run = (passed: boolean[]) => checkRecoveryFile(file,
      passed.map((ok, i) => ({ name: name + " " + i, passed: ok })), [[2, file, name]]);
    expect(run([true, true])).toEqual([2]);
    expect(() => run([true, false])).toThrow(/recovery check 2/);
    expect(() => checkRecoveryFile(file, [{ name: "changed title", passed: true }], [[2, file, name]]))
      .toThrow(/recovery check 2/);
    expect(() => recoveryReporter().onPathsCollected?.([file])).toThrow(/excluded before sharding/);
  });

  it("runs standalone blog binding recovery guards without ignoring failures", () => {
    const phases = workflow.split(/\n(?= {6}- )/)
      .filter(phase => phase.startsWith("      - name: Validate blog binding recovery guards\n"));
    expect(phases).toHaveLength(1);
    const phase = phases[0];
    expect(phase).toContain("run: node --test scripts/blogBindingRecovery.test.mjs");
    expect(phase.match(/^ {8}run: (.+)$/m)?.[1]).toBe("node --test scripts/blogBindingRecovery.test.mjs");
    expect(phase).not.toContain("continue-on-error");
    expect(phase).not.toMatch(/\|\||&&|if:|--test-skip-pattern|--test-only/);
  });

  it("runs practice topic recovery with the configured learner browser journeys", () => {
    const phase = job("browser").split("- name: Browser-test Teams access, purchase confirmation, Equipment Lab and learner journeys")[1];
    const command = phase.match(/run: (node --require \.\/scripts\/test-safety\.cjs \.\/node_modules\/@playwright\/test\/cli\.js test[^\n]*)/)?.[1];
    expect(command).toBeDefined();
    expect(command?.split(/\s+/)).toContain("e2e/quiz-screen-fit.spec.ts");
    expect(command?.split(/\s+/)).toContain("e2e/practice-topic-recovery.spec.ts");
    expect(command?.split(/\s+/)).toContain("e2e/course-chunk-recovery.spec.ts");
    expect(phase).not.toContain("continue-on-error");
  });
});

import { describe, expect, it } from "vitest";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
// @ts-ignore Standalone ESM audit helpers are tested directly without a build step.
import { ciEngineTestSelectors, discoverEngineTestFiles, engineTestGroups, evaluateEngineTestGroups, isolatedVitestArgs } from "../scripts/lib/dailyAudit.mjs";

const root = "/repo";
const parity = "server/interactiveContent/engine/overlayMemory.test.ts";
const files = ["server/interactiveContent/engine/newNested/check.spec.ts", parity, "server/interactiveRouter.test.ts", "server/interactiveProgress.router.test.ts"].sort();
const successfulRun = () => ({ exitCode: 0, timedOut: false, outputLimited: false, signal: null, error: null });
const reportFor = (names: string[]) => ({ success: true, numTotalTests: names.length, numPassedTests: names.length, numFailedTests: 0, numPendingTests: 0,
  numTotalTestSuites: names.length, numPassedTestSuites: names.length, numFailedTestSuites: 0, numPendingTestSuites: 0,
  testResults: names.map(name => ({ name: resolve(root, name), status: "passed", assertionResults: [{ status: "passed" }] })) });
const attempts = () => engineTestGroups(files).map((group: { name: string; files: string[] }) => ({ name: group.name, files: group.files,
  run: successfulRun(), report: reportFor(group.files) }));

describe("daily audit bounded engine checkpoints", () => {
  it("discovers every nested test/spec and the two guarded CI routers", async () => {
    const dir = await mkdtemp(join(tmpdir(), "daily-audit-engine-inventory-"));
    try {
      await mkdir(join(dir, "server/interactiveContent/engine/newNested"), { recursive: true });
      for (const file of [...files.filter(file => file.includes("/engine/")), "server/interactiveContent/engine/helper.ts"]) await writeFile(join(dir, file), "// fixture\n");
      const selectors = ciEngineTestSelectors(await readFile(".github/workflows/quality.yml", "utf8"));
      expect(await discoverEngineTestFiles(dir, selectors)).toEqual(files);
      await expect(discoverEngineTestFiles(dir, selectors.slice(1))).rejects.toThrow(/selectors/);
    } finally { await rm(dir, { recursive: true, force: true }); }
  });

  it("keeps every file exactly once, checkpoints parity, and retains bounded CI memory/worker settings", async () => {
    const selectors = ciEngineTestSelectors(await readFile(".github/workflows/quality.yml", "utf8"));
    const actual = await discoverEngineTestFiles(process.cwd(), selectors);
    const groups = engineTestGroups(actual);
    expect(groups.map((group: { files: string[] }) => group.files).flat().sort()).toEqual(actual);
    expect(groups[0]).toEqual({ name: "unit-engine-parity", files: [parity], timeoutMs: 360000 });
    expect(groups[1].timeoutMs).toBe(720000);
    for (const group of groups) {
      const args = isolatedVitestArgs(root, "/empty/config", [], "/empty/report", selectors, group.files);
      expect(args.slice(0, 5)).toEqual(["--max-old-space-size=8192", "--require", "/repo/scripts/test-safety.cjs", "--import", "tsx"]);
      expect(args.slice(args.indexOf("--maxWorkers"), args.indexOf("--maxWorkers") + 4)).toEqual(["--maxWorkers", "1", "--minWorkers", "1"]);
      expect(args).toContain("--no-file-parallelism");
      expect(args).not.toContain("--exclude");
      expect(args).toContain("--reporter=json");
      expect(args).toContain("--reporter=default");
      expect(group.files.every((file: string) => args.includes(file))).toBe(true);
      expect(() => isolatedVitestArgs(root, "/config", ["**/*"], "/report", selectors, group.files)).toThrow(/excluded/);
    }
  });

  it.each([[], files.filter(file => file !== parity), [...files, files[0]], [...files, "server/other.test.ts"], [...files, "server/interactiveContent/engine/../escape.test.ts"]].map(inventory => [inventory]))(
    "rejects an incomplete or unsafe engine inventory %j", inventory => {
      expect(() => engineTestGroups(inventory)).toThrow(/inventory/);
    });

  it("accepts only complete consistent non-overlapping JSON for all planned files", () => {
    expect(evaluateEngineTestGroups(root, files, attempts())).toMatchObject({ status: "pass", plannedFiles: 4, completedFiles: 4 });
  });

  it.each(["missing-group", "swapped-plan", "missing-file", "duplicate-file", "extra-file", "wrong-root", "missing-report", "inconsistent-report"])(
    "blocks %s even with successful process exits", mutation => {
      const data = attempts();
      switch (mutation) {
        case "missing-group": data.pop(); break;
        case "swapped-plan": data[1].files = [parity]; break;
        case "missing-file": data[1].report = reportFor(data[1].files.slice(1)); break;
        case "duplicate-file": data[1].report = reportFor([data[1].files[0], data[1].files[0], data[1].files[2]]); break;
        case "extra-file": data[1].report = reportFor([...data[1].files, "server/extra.test.ts"]); break;
        case "wrong-root": data[0].report.testResults[0].name = "/elsewhere/" + parity; break;
        case "missing-report": data[0].report = null; break;
        case "inconsistent-report": data[0].report.numPassedTests = 100; break;
      }
      expect(evaluateEngineTestGroups(root, files, data).status).toBe("blocked");
    });

  it("retains blocked timeout/signal/output failure even if an old full green report exists", () => {
    for (const problem of [{ timedOut: true }, { outputLimited: true }, { signal: "SIGTERM" }, { error: "deadline reached" }]) {
      const data = attempts(); data[0].run = { ...data[0].run, ...problem };
      expect(evaluateEngineTestGroups(root, files, data).status).toBe("blocked");
    }
  });

  it("keeps failures and pending tests visible in aggregate evidence", () => {
    const failed = attempts(); failed[1].run.exitCode = 1;
    expect(evaluateEngineTestGroups(root, files, failed).status).toBe("fail");
    const pending = attempts(); pending[0].report.numTotalTests++; pending[0].report.numPendingTests++;
    pending[0].report.testResults[0].assertionResults.push({ status: "pending" });
    expect(evaluateEngineTestGroups(root, files, pending).status).toBe("warn");
  });
});

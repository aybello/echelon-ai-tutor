import { describe, expect, it } from "vitest";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
// @ts-ignore Standalone ESM audit helpers are tested directly without a build step.
import { isolatedTestEnv, isolatedBrowserTestEnv, ciDeterministicExcludes, ciEngineTestSelectors, isolatedVitestArgs, runCommand, evaluateVitest, combineTestAttempts, parseTrpc, validateQuestion, validateQuizReply, classifyTutorReply, evaluateTutorSequence, tutorHistoryAssessment, importJourneyResults, validateJourneyReport, evaluateServingReleaseIdentity, createAuditBudget, createAuditApiThrottle, auditRateLimitHeaders, summarizeResults } from "../scripts/lib/dailyAudit.mjs";

const envelope = (data: unknown) => JSON.stringify([{ result: { data: { json: data } } }]);
const trpcError = (code: string) => JSON.stringify([{ error: { json: { message: "test error", data: { code } } } }]);
const question = () => ({ id: 1, module: "Water", question: "What is detention time?", options: ["a", "b", "c", "d"], correctIndex: 0,
  explanation: "Volume divided by flow.", isCalc: false, attemptToken: "test-only-receipt" });
const quiz = (count = 1) => ({ questions: Array.from({ length: count }, (_, index) => ({ ...question(), id: index + 1 })), locked: true, total: 100, trialLimit: 15 });
const run = (exitCode = 0) => ({ exitCode, timedOut: false, outputLimited: false, signal: null, error: null });
const report = () => ({ success: true, numTotalTests: 1, numPassedTests: 1, numFailedTests: 0, numPendingTests: 0,
  numTotalTestSuites: 1, numPassedTestSuites: 1, numFailedTestSuites: 0, numPendingTestSuites: 0,
  testResults: [{ name: "/repo/server/dailyAudit.test.ts", status: "passed", assertionResults: [{ status: "passed" }] }] });
const oit = { courseKey: "oit", track: "oit", isFreeBeta: false };
const beta = { courseKey: "electrician-309a", track: "construction-electrician", isFreeBeta: true };

describe("daily audit test isolation and full JSON evidence", () => {
  it("does not inherit database, email, API, release or Node preload credentials", () => {
    const env = isolatedTestEnv({ PATH: "/usr/bin", NODE_ENV: "production", DEPLOYMENT_ENV: "production", DATABASE_URL: "mysql://production",
      EXTERNAL_DATABASE_URL: "mysql://production", EXTERNAL_DATABASE_CA: "secret certificate", DATABASE_CUTOVER_USE_EXTERNAL_TARGET: "true",
      JWT_SECRET: "production-secret", SMTP_HOST: "production-mail", SMTP_PASS: "production-password", OPENAI_API_KEY: "production-key",
      BUILT_IN_FORGE_API_KEY: "production-forge", NODE_OPTIONS: "--require=production-preload.cjs", BUILD_COMMIT_SHA: "production-release" });
    expect(env.NODE_ENV).toBe("test"); expect(env.DEPLOYMENT_ENV).toBe("test");
    expect(env.JWT_SECRET).toBe("test-only-not-for-production"); expect(env.SMTP_HOST).toBe("127.0.0.1");
    expect(env.SMTP_USER).toBe("audit@echelon.test");
    for (const key of ["DATABASE_URL", "EXTERNAL_DATABASE_URL", "EXTERNAL_DATABASE_CA", "DATABASE_CUTOVER_USE_EXTERNAL_TARGET",
      "OPENAI_API_KEY", "BUILT_IN_FORGE_API_KEY", "NODE_OPTIONS", "BUILD_COMMIT_SHA"]) expect(env).not.toHaveProperty(key);
  });
  it("locates existing browsers from the caller HOME without restoring that HOME or forwarding secrets", () => {
    const parent = { PATH: "/usr/bin", HOME: "/caller-home", DATABASE_URL: "mysql://production",
      BUILT_IN_FORGE_API_KEY: "production-forge", NODE_OPTIONS: "--require=production-preload.cjs" };
    const env = isolatedBrowserTestEnv(parent, "/empty-test-home");
    expect(env).toEqual({ ...isolatedTestEnv(parent, "/empty-test-home"), PLAYWRIGHT_BROWSERS_PATH: "/caller-home/.cache/ms-playwright" });
    expect(env.HOME).toBe("/empty-test-home"); expect(env.TMPDIR).toBe("/empty-test-home");
    expect(isolatedBrowserTestEnv({}, "/empty-test-home").PLAYWRIGHT_BROWSERS_PATH).toBe("/home/ubuntu/.cache/ms-playwright");
  });
  it("forwards only an explicit browser directory to browser commands, never ordinary isolated commands", () => {
    const parent = { HOME: "/caller-home", PLAYWRIGHT_BROWSERS_PATH: "/installed browsers", SMTP_PASS: "production-password" };
    expect(isolatedBrowserTestEnv(parent, "/empty-test-home")).toEqual({
      ...isolatedTestEnv(parent, "/empty-test-home"), PLAYWRIGHT_BROWSERS_PATH: "/installed browsers",
    });
    expect(isolatedTestEnv(parent, "/empty-test-home")).not.toHaveProperty("PLAYWRIGHT_BROWSERS_PATH");
  });
  it.each(["", "0", "relative/cache", "https://example.invalid/cache", "/cache\nsecret", "/cache\u0000"])(
    "rejects an invalid explicit browser directory: %j", path => {
      expect(() => isolatedBrowserTestEnv({ PLAYWRIGHT_BROWSERS_PATH: path }, "/empty-test-home")).toThrow(/browser.*absolute.*directory/i);
    });
  it("forwards an explicit Chromium executable only to the browser environment", () => {
    const parent = { PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH: "/usr/lib/chromium/chromium", DATABASE_URL: "mysql://production" };
    expect(isolatedBrowserTestEnv(parent).PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH).toBe(parent.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH);
    expect(isolatedBrowserTestEnv(parent)).not.toHaveProperty("DATABASE_URL");
    expect(isolatedTestEnv(parent)).not.toHaveProperty("PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH");
    expect(isolatedBrowserTestEnv({})).not.toHaveProperty("PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH");
  });
  it.each(["", "chromium", "https://example.invalid/chromium", "/bin/chromium\n", "/bin/chromium\u0000", "/bin/chromium\u007f"])(
    "rejects an invalid explicit Chromium executable: %j", path => {
      expect(() => isolatedBrowserTestEnv({ PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH: path })).toThrow(/executable.*absolute/i);
    });
  it("uses the actual deterministic CI exclude list and does not exclude release tests", async () => {
    const yaml = await readFile(".github/workflows/quality.yml", "utf8");
    const excludes = ciDeterministicExcludes(yaml);
    expect(excludes).toEqual([
      "**/*.integration.test.ts", "**/*.mysql.test.ts", "**/mysql.test.ts", "server/interactiveContent/engine/**", "server/interactiveRouter.test.ts",
      "server/interactiveProgress.router.test.ts", "server/_core/access.test.ts", "server/accessService.test.ts", "server/emailOtp.test.ts",
      "server/ki001.otp.test.ts", "server/purchase.flow.test.ts", "server/subscription.flow.test.ts", "server/org.teams.test.ts",
      "server/quiz.serverScoring.test.ts", "server/exam.submitMock.test.ts", "server/stripe/individualExamPass.test.ts",
      "server/stripe/validateOneTimeCheckout.test.ts", "server/stripe/webhook.handler.test.ts", "server/webhook.integration.test.ts",
      "server/flashcardReliability.integration.test.ts", "server/trainingRouter.integration.test.ts", "server/learnerReliability.integration.test.ts",
      "server/wpiBlueprintRelease.integration.test.ts", "server/courseReporting.integration.test.ts", "server/practicePaging.integration.test.ts",
      "server/learnerBankModules.integration.test.ts", "server/billingJobs.integration.test.ts", "server/examDateRecords.integration.test.ts",
      "server/ceuLearning.integration.test.ts", "server/blogWorkflow.integration.test.ts", "server/jobBoardReliability.integration.test.ts",
    ]);
    expect(excludes).not.toContain("server/release.test.ts");
    expect(excludes).not.toContain("server/buildRelease.test.ts");
    expect(() => ciDeterministicExcludes("unrecognized workflow")).toThrow();
  });
  it("parses old and guarded CI commands identically and rejects unrecognized or bypassed commands", async () => {
    const yaml = await readFile(".github/workflows/quality.yml", "utf8");
    const guarded = "node --require ./scripts/test-safety.cjs ./node_modules/vitest/vitest.mjs run";
    expect(yaml).toContain(guarded);
    expect(ciDeterministicExcludes(yaml.replace(guarded, "pnpm exec vitest run"))).toEqual(ciDeterministicExcludes(yaml));
    expect(() => ciDeterministicExcludes(yaml.replace(guarded, "node ./node_modules/vitest/vitest.mjs run"))).toThrow();
    expect(() => ciDeterministicExcludes(yaml.replace(guarded, `${guarded} || true`))).toThrow();
    expect(() => ciDeterministicExcludes(yaml.replace("--exclude '**/*.integration.test.ts'", ""))).toThrow();
  });
  it("requires the complete shard matrix and refuses other workflow expressions", async () => {
    const yaml = await readFile(".github/workflows/quality.yml", "utf8");
    const flag = "--shard=${{ matrix.shard }}";
    const matrix = '["1/4", "2/4", "3/4", "4/4"]';
    expect(yaml).toContain(matrix);
    for (const change of [
      yaml.replace(matrix, '["1/4", "2/4", "3/4"]'),
      yaml.replace(matrix, '["1/4", "2/4", "3/4", "3/4"]'),
      yaml.replace(matrix, matrix + "\n        exclude: [{shard: '1/4'}]"),
      yaml.replace("fail-fast: false", "fail-fast: true"),
      yaml.replace("    strategy:", "    continue-on-error: true\n    strategy:"),
      ...["if: false", "continue-on-error: true", "shell: python"].map(key =>
        yaml.replace("          SMTP_PASS: test-only-placeholder", "$&\n        " + key)),
      yaml.replace(flag, ""), yaml.replace(flag, "--shard=1/4"),
      yaml.replace(flag, "--shard=${{ env.SHARD }}"),
      yaml.replace(flag, flag + " || true"), yaml.replace(flag, flag + "\n          " + flag),
    ]) expect(() => ciDeterministicExcludes(change)).toThrow();
  });
  it("fails closed on blank or comment continuations and parses equals exclusions", async () => {
    const yaml = await readFile(".github/workflows/quality.yml", "utf8");
    const line = "          --exclude server/emailOtp.test.ts";
    expect(yaml).toContain(line);
    for (const insertion of ["\n", "\n          # shell comment", "\n        # YAML comment", "\n          ", "\n            --exclude server/hidden.test.ts"]) {
      expect(() => ciDeterministicExcludes(yaml.replace(line, `${insertion}\n${line}`))).toThrow();
    }
    const equals = yaml.replace("--exclude '**/*.integration.test.ts'", "--exclude='**/*.integration.test.ts'")
      .replace("--exclude server/emailOtp.test.ts", "--exclude=server/emailOtp.test.ts");
    expect(ciDeterministicExcludes(equals)).toEqual(ciDeterministicExcludes(yaml));
    expect(() => ciDeterministicExcludes(yaml.replace(line, `${line}\n          --exclude=`))).toThrow();
    expect(() => ciDeterministicExcludes(yaml.replace(line, `${line}\n          --exclude **/*.test.ts`))).toThrow();
    const inline = yaml.replace("      - name: Deterministic unit and acceptance tests\n        run: >-\n          ",
      "      - name: Deterministic unit and acceptance tests\n        run: ");
    expect(() => ciDeterministicExcludes(inline)).toThrow();
  });
  it("proves every moved exclusion runs in the guarded one-worker engine group", async () => {
    const yaml = await readFile(".github/workflows/quality.yml", "utf8");
    const selectors = ciEngineTestSelectors(yaml);
    expect(selectors).toEqual(["server/interactiveContent/engine", "server/interactiveRouter.test.ts", "server/interactiveProgress.router.test.ts"]);
    const args = isolatedVitestArgs("/repo", "/isolated/config.mjs", [], "/isolated/engine.json", selectors);
    expect(args.slice(0, 5)).toEqual(["--max-old-space-size=8192", "--require", "/repo/scripts/test-safety.cjs", "--import", "tsx"]);
    expect(args.slice(args.indexOf("--maxWorkers"), args.indexOf("--maxWorkers") + 4)).toEqual(["--maxWorkers", "1", "--minWorkers", "1"]);
    expect(selectors.every((selector: string) => args.includes(selector))).toBe(true);
    expect(args).not.toContain("--exclude");
    expect(() => isolatedVitestArgs("/repo", "/config", [], "/report", selectors.slice(1))).toThrow();
  });
  it("streams bounded suite progress without replacing the complete JSON evidence", () => {
    for (const selectors of [null, ["server/interactiveContent/engine", "server/interactiveRouter.test.ts", "server/interactiveProgress.router.test.ts"]]) {
      const args = isolatedVitestArgs("/repo", "/config", [], "/report", selectors);
      expect(args).toContain("--reporter=default");
      expect(args).toContain("--reporter=json");
      expect(args).toContain("--outputFile.json=/report");
      expect(args).not.toContain("--outputFile=/report");
    }
  });
  it.each([
    ["missing group", "      - name: Engine and interactive router tests (one bounded worker)", "      - name: Removed engine tests"],
    ["missing engine directory", "          server/interactiveContent/engine\n", ""],
    ["missing content router", "          server/interactiveRouter.test.ts\n", ""],
    ["missing progress router", "          server/interactiveProgress.router.test.ts\n", ""],
    ["missing preload", "--max-old-space-size=8192 --require ./scripts/test-safety.cjs", "--max-old-space-size=8192"],
    ["invalid worker count", "run --maxWorkers 1 --minWorkers 1", "run --maxWorkers 2 --minWorkers 1"],
    ["invalid minimum workers", "run --maxWorkers 1 --minWorkers 1", "run --maxWorkers 1 --minWorkers 0"],
    ["missing heap", "--max-old-space-size=8192 ", ""],
    ["invalid heap", "--max-old-space-size=8192", "--max-old-space-size=4096"],
    ["hidden tests", "          server/interactiveContent/engine\n", "          server/interactiveContent/engine --exclude server/interactiveContent/engine/hidden.test.ts\n"],
    ["bypassed failure", "          server/interactiveProgress.router.test.ts\n", "          server/interactiveProgress.router.test.ts || true\n"],
    ["conditional execution", "      - name: Engine and interactive router tests (one bounded worker)\n", "      - name: Engine and interactive router tests (one bounded worker)\n        if: false\n"],
    ["ignored failure", "      - name: Engine and interactive router tests (one bounded worker)\n", "      - name: Engine and interactive router tests (one bounded worker)\n        continue-on-error: true\n"],
    ["unsafe environment", '          TSX_DISABLE_CACHE: "1"', '          NODE_OPTIONS: "--max-old-space-size=8192"'],
    ["missing test environment", '          TSX_DISABLE_CACHE: "1"', '          NODE_ENV: production'],
    ["unsafe credential", '          TSX_DISABLE_CACHE: "1"', '          DATABASE_URL: mysql://production'],
    ["overlapping generic group", "          --exclude 'server/interactiveContent/engine/**'\n", ""],
  ])("rejects a moved CI group with %s", async (_name, before, after) => {
    const yaml = await readFile(".github/workflows/quality.yml", "utf8");
    expect(yaml).toContain(before);
    expect(() => ciDeterministicExcludes(yaml.replace(before, after))).toThrow();
  });
  it("runs the actual isolated audit Vitest invocation with its safety preload", async () => {
    const dir = await mkdtemp(join(tmpdir(), "daily-audit-vitest-"));
    try {
      const root = process.cwd(), config = join(dir, "vitest.config.mjs"), reportPath = join(dir, "vitest.json");
      await writeFile(config, `import base from ${JSON.stringify(pathToFileURL(resolve(root, "vitest.config.ts")).href)};\nexport default { ...base, envFile: false, envDir: ${JSON.stringify(dir)} };\n`);
      const args = isolatedVitestArgs(root, config, [], reportPath);
      expect(args.slice(0, 4)).toEqual(["--require", resolve(root, "scripts/test-safety.cjs"), "--import", "tsx"]);
      args.push("server/ciBrowserRuntime.test.ts");
      const result = await runCommand(process.execPath, args, { cwd: root, env: isolatedBrowserTestEnv(process.env, dir), logPath: join(dir, "vitest.log"), timeoutMs: 20_000 });
      expect(result.exitCode, result.tail).toBe(0);
      expect(evaluateVitest(result, JSON.parse(await readFile(reportPath, "utf8"))).status).toBe("pass");
    } finally { await rm(dir, { recursive: true, force: true }); }
  }, 25_000);
  it("runs the audit invocation from a genuinely unpreloaded env -i parent", async () => {
    const dir = await mkdtemp(join(tmpdir(), "daily-audit-unpreloaded-"));
    try {
      const root = process.cwd(), config = join(dir, "vitest.config.mjs"), reportPath = join(dir, "vitest.json");
      await writeFile(config, `import base from ${JSON.stringify(pathToFileURL(resolve(root, "vitest.config.ts")).href)};\nexport default { ...base, envFile: false, envDir: ${JSON.stringify(dir)} };\n`);
      const helper = pathToFileURL(resolve(root, "scripts/lib/dailyAudit.mjs")).href;
      const parent = `
        import { isolatedTestEnv, isolatedVitestArgs, runCommand, evaluateVitest } from ${JSON.stringify(helper)};
        import { readFile } from 'node:fs/promises';
        if (process.env.NODE_OPTIONS || process._preload_modules.length || globalThis.__echelonTestSafetyInstalled) throw Error('parent was preloaded');
        const args = isolatedVitestArgs(${JSON.stringify(root)}, ${JSON.stringify(config)}, [], ${JSON.stringify(reportPath)});
        args.push('server/ciBrowserRuntime.test.ts');
        const env = isolatedTestEnv(process.env, ${JSON.stringify(dir)});
        const negative = await runCommand(process.execPath, args.slice(2), { cwd: ${JSON.stringify(root)}, env, logPath: ${JSON.stringify(join(dir, "negative.log"))}, timeoutMs: 20000 });
        if (negative.exitCode === 0 || negative.timedOut || negative.error || !negative.tail.includes('[test safety]')) throw Error('unpreloaded negative control did not fail safely: ' + negative.tail);
        const result = await runCommand(process.execPath, args, { cwd: ${JSON.stringify(root)}, env, logPath: ${JSON.stringify(join(dir, "inner.log"))}, timeoutMs: 20000 });
        if (result.exitCode !== 0 || evaluateVitest(result, JSON.parse(await readFile(${JSON.stringify(reportPath)}, 'utf8'))).status !== 'pass') throw Error(result.tail);
        console.log('UNPRELOADED_PARENT_GUARDED_CHILD_PASSED');`;
      const result = await runCommand("/usr/bin/env", ["-i", `PATH=${process.env.PATH}`, `HOME=${dir}`, process.execPath, "--input-type=module", "-e", parent], {
        cwd: root, env: isolatedTestEnv(process.env, dir), logPath: join(dir, "parent.log"), timeoutMs: 25_000,
      });
      expect(result.exitCode, result.tail).toBe(0);
      expect(result.tail).toContain("UNPRELOADED_PARENT_GUARDED_CHILD_PASSED");
    } finally { await rm(dir, { recursive: true, force: true }); }
  }, 30_000);
  it("passes only actual executed, consistent JSON and a zero exit", () => {
    expect(evaluateVitest(run(), report()).status).toBe("pass");
    expect(evaluateVitest(run(1), report()).status).toBe("fail");
    expect(evaluateVitest(run(2), null).status).toBe("blocked");
    expect(evaluateVitest(run(), null).status).toBe("blocked");
    expect(evaluateVitest(run(), {}).status).toBe("blocked");
  });
  it("does not pass a no-tests, missing-summary or inconsistent report", () => {
    expect(evaluateVitest(run(), { ...report(), testResults: [] }).status).toBe("blocked");
    expect(evaluateVitest(run(), { ...report(), numPassedTests: 40 }).status).toBe("blocked");
    expect(evaluateVitest(run(), { ...report(), numTotalTests: 0, numPassedTests: 0, testResults: [] }).status).toBe("blocked");
    expect(evaluateVitest(run(), { ...report(), testResults: [{ status: "passed", assertionResults: [{ status: "future-status" }] }] }).status).toBe("blocked");
  });
  it("does not pass a failed suite, failed assertion, unsuccessful summary or killed command", () => {
    expect(evaluateVitest(run(), { ...report(), success: false }).status).toBe("fail");
    expect(evaluateVitest(run(), { ...report(), testResults: [{ status: "failed", assertionResults: [] }] }).status).toBe("fail");
    expect(evaluateVitest(run(), { ...report(), testResults: [{ status: "passed", assertionResults: [{ status: "failed" }] }] }).status).toBe("fail");
    expect(evaluateVitest(run(), { ...report(), numFailedTestSuites: 1 }).status).toBe("fail");
    expect(evaluateVitest(run(), { ...report(), snapshot: { failure: true } }).status).toBe("fail");
    expect(evaluateVitest({ ...run(), timedOut: true }, report()).status).toBe("blocked");
    expect(evaluateVitest({ ...run(), signal: "SIGTERM" }, report()).status).toBe("blocked");
  });
  it("keeps pending coverage visible and a passing flaky rerun a warning", () => {
    const pending = { ...report(), numTotalTests: 2, numPendingTests: 1, testResults: [{ status: "passed", assertionResults: [{ status: "passed" }, { status: "pending" }] }] };
    expect(evaluateVitest(run(), pending).status).toBe("warn");
    expect(combineTestAttempts({ status: "fail", detail: "first run failed" }, { status: "pass" }).status).toBe("warn");
  });
});

describe("daily audit API request pacing", () => {
  function fixture() {
    let clock = 0;
    const waits: number[] = [];
    const now = () => clock;
    const budget = createAuditBudget(300_000, now, 5000);
    const throttle = createAuditApiThrottle({ budget, now, wallNow: () => 1_700_000_000_000,
      wait: async (ms: number) => { waits.push(ms); clock += ms; } });
    return { throttle, waits, now, advance: (ms: number) => { clock += ms; } };
  }
  const ok = () => ({ status: 200, headers: new Headers() });
  it("spaces 120 concurrent API requests sequentially per origin, with no catch-up burst", async () => {
    const { throttle, now, advance } = fixture();
    const starts: number[] = [];
    let active = 0;
    await Promise.all(Array.from({ length: 120 }, (_, i) => throttle.run(`https://audit.invalid/api/trpc/quiz?bank=${i}`, async () => {
      expect(active++).toBe(0);
      starts.push(now());
      await Promise.resolve();
      if (i === 50) advance(5000);
      active--;
      return ok();
    })));
    expect(starts).toHaveLength(120);
    expect(starts.slice(1).every((start, i) => start - starts[i] >= 1100)).toBe(true);
    expect(starts.every(start => starts.filter(other => other >= start && other < start + 60_000).length <= 60)).toBe(true);
  });
  it("does not delay documents or unrelated API origins", async () => {
    const { throttle, waits, now } = fixture();
    await throttle.run("https://one.invalid/api/health", ok);
    await throttle.run("https://one.invalid/quiz", ok);
    await throttle.run("https://two.invalid/api/health", ok);
    expect(waits).toEqual([]);
    expect(now()).toBe(0);
  });
  it.each([
    [{ "retry-after": "12", "ratelimit-reset": "15" }, 15_000],
    [{ "retry-after": new Date(1_700_000_020_000).toUTCString() }, 20_000],
    [{ "x-ratelimit-reset": "1700000025" }, 25_000],
    [{ ratelimit: '"general";r=0;t=18' }, 18_000],
    [{ "retry-after": "invalid", "ratelimit-reset": "-1" }, 60_000],
    [{}, 60_000],
  ])("retains a 429 and cools down only later requests: %j", async (headers, delay) => {
    const { throttle, waits } = fixture();
    let calls = 0;
    const limited = { status: 429, headers: new Headers(headers as Record<string, string>), body: "Too many requests" };
    const first = await throttle.run("https://audit.invalid/api/trpc/quiz", () => { calls++; return limited; });
    expect(first).toBe(limited);
    expect(calls).toBe(1);
    expect(validateQuizReply(first.status, first.body, { previewLimit: 15 }).status).toBe("fail");
    await throttle.run("https://audit.invalid/api/health", ok);
    expect(waits).toEqual([delay]);
    expect(calls).toBe(1); // No retry converted the original failure into a pass.
  });
  it("allowlists all public rate-limit diagnostics but not cookies or credentials", () => {
    expect(auditRateLimitHeaders(new Headers({ "Retry-After": "60", "RateLimit-Limit": "100", "RateLimit-Remaining": "0",
      "RateLimit-Reset": "60", "RateLimit-Policy": "100;w=60", "X-RateLimit-Limit": "100", "Set-Cookie": "private", Authorization: "private" })))
      .toEqual({ "retry-after": "60", "ratelimit-limit": "100", "ratelimit-remaining": "0", "ratelimit-reset": "60",
        "ratelimit-policy": "100;w=60", "x-ratelimit-limit": "100" });
  });
  it("does not sleep or issue a request when cooldown exceeds the shared deadline", async () => {
    const { throttle, waits, advance } = fixture();
    await throttle.run("https://audit.invalid/api/health", ok);
    advance(294_000);
    await throttle.run("https://audit.invalid/api/health", ok);
    let called = false;
    await expect(throttle.run("https://audit.invalid/api/health", () => { called = true; return ok(); })).rejects.toThrow(/deadline/);
    expect(called).toBe(false);
    expect(waits).toEqual([]);
  });
  it("rechecks the monotonic deadline after an oversleep", async () => {
    let clock = 0, calls = 0;
    const throttle = createAuditApiThrottle({ budget: createAuditBudget(10_000, () => clock, 0), now: () => clock,
      wait: async () => { clock = 10_001; } });
    await throttle.run("https://audit.invalid/api/health", ok);
    await expect(throttle.run("https://audit.invalid/api/health", () => { calls++; return ok(); })).rejects.toThrow(/deadline/);
    expect(calls).toBe(0);
  });
  it("cancels a throttle sleep without issuing or poisoning the next request", async () => {
    const controller = new AbortController();
    let clock = 0, calls = 0;
    const throttle = createAuditApiThrottle({ budget: createAuditBudget(10_000, () => clock, 0), now: () => clock,
      wait: async (ms: number, signal: AbortSignal) => {
        if (signal) { controller.abort(); signal.throwIfAborted(); }
        clock += ms;
      } });
    await throttle.run("https://audit.invalid/api/health", ok);
    await expect(throttle.run("https://audit.invalid/api/health", () => { calls++; return ok(); }, { signal: controller.signal })).rejects.toThrow();
    expect(calls).toBe(0);
    await expect(throttle.run("https://audit.invalid/api/health", ok)).resolves.toMatchObject({ status: 200 });
  });
  it("does not retry transport failures and still spaces later requests", async () => {
    const { throttle, waits } = fixture();
    let calls = 0;
    await expect(throttle.run("https://audit.invalid/api/health", () => { calls++; throw new Error("fixture failure"); })).rejects.toThrow("fixture failure");
    await throttle.run("https://audit.invalid/api/health", ok);
    expect(calls).toBe(1);
    expect(waits).toEqual([1100]);
  });
});

describe("daily audit live API contracts", () => {
  it("rejects unknown envelopes, non-JSON, non-success HTTP and empty quiz payloads", () => {
    for (const body of ["", "<html>Unavailable</html>", "{}", "[]", "[{}]", JSON.stringify({ questions: [question()] })]) {
      expect(validateQuizReply(200, body, { previewLimit: 15 }).status).toBe("fail");
    }
    expect(parseTrpc(500, envelope({ reply: "looks successful" })).kind).toBe("invalid");
    expect(validateQuizReply(500, envelope(quiz()), { previewLimit: 15 }).status).toBe("fail");
    expect(validateQuizReply(200, envelope({ ...quiz(), questions: [] }), { previewLimit: 15 }).status).toBe("fail");
    expect(validateQuizReply(200, envelope([question()]), { previewLimit: 15 }).status).toBe("fail");
  });
  it("validates nonempty preview shape, bounds, locked flag, totals and typed questions", () => {
    expect(validateQuizReply(200, envelope(quiz()), { previewLimit: 15 }).status).toBe("pass");
    for (const data of [quiz(16), { ...quiz(), locked: false }, { ...quiz(), trialLimit: 30 }, { ...quiz(), total: 0 },
      { ...quiz(), questions: [question(), question()] }, { ...quiz(), questions: [{ ...question(), correctIndex: 4 }] },
      { ...quiz(), questions: [{ ...question(), attemptToken: undefined }] }, { ...quiz(), questions: [{ ...question(), options: [] }] }]) {
      expect(validateQuizReply(200, envelope(data), { previewLimit: 15 }).status).toBe("fail");
    }
  });
  it("uses surface-specific imported limits, not a global fifteen-question assumption", () => {
    const data = { ...quiz(30), trialLimit: 30 };
    expect(validateQuizReply(200, envelope(data), { previewLimit: 30 }).status).toBe("pass");
    expect(validateQuizReply(200, envelope(data), { previewLimit: 15 }).status).toBe("fail");
  });
  it("exempts deliberate free 309A from the paid preview limit but not question validation", () => {
    const data = { questions: quiz(25).questions, total: 25 };
    expect(validateQuizReply(200, envelope(data), { isFreeBeta: true }).status).toBe("pass");
    expect(validateQuizReply(200, envelope({ questions: [], total: 0 }), { isFreeBeta: true }).status).toBe("fail");
    expect(validateQuizReply(200, envelope({ ...data, questions: [{ ...question(), explanation: "" }] }), { isFreeBeta: true }).status).toBe("fail");
  });
  it("checks published question structure without claiming factual correctness", () => {
    expect(validateQuestion(question())).toBeNull();
    expect(validateQuestion({ ...question(), id: 0 })).toMatch(/id/);
    expect(validateQuestion({ ...question(), correctIndex: 1.2 })).toMatch(/correctIndex/);
    expect(validateQuestion({ ...question(), options: ["a", "b", "", "d"] })).toMatch(/option/);
    expect(validateQuestion({ ...question(), steps: {} })).toMatch(/steps/);
    expect(validateQuestion({ ...question(), steps: [{ label: "Formula", content: "V / Q" }] })).toBeNull();
    expect(validateQuestion({ ...question(), steps: [{ l: "Answer without a body" }] })).toMatch(/steps/);
    expect(validateQuestion({ ...question(), steps: [null] })).toMatch(/steps/);
  });

  it("accepts a substantive legacy calculation preserved in a label field", () => {
    const steps = [{ l: "Step 2 — Area A = π × (0.3/2)^2 = π × 0.0225 = 0.0707 m²" }];
    expect(validateQuestion({ ...question(), steps })).toBeNull();
  });

  it("requires a complete legacy calculation and preserves canonical-body precedence", () => {
    expect(validateQuestion({ ...question(), steps: [{ l: "Step 2 result = 7" }] })).toBeNull();
    expect(validateQuestion({ ...question(), steps: [{ l: "Y = 0.50" }] })).toBe("invalid worked steps");
    expect(validateQuestion({ ...question(), steps: [{ l: "This label needs review" }] })).toBe("invalid worked steps");
    expect(validateQuestion({ ...question(), steps: [{ l: "Step 2 result = 7", c: "Canonical body" }] })).toBeNull();
  });

  it("accepts losslessly rendered legacy string bodies and mixed canonical steps", () => {
    const steps = ["H = (70 psi − 30 psi) × 2.31 ft/psi", { l: "Result", c: "92.4 ft" }];
    expect(validateQuestion({ ...question(), steps })).toBeNull();
    expect(validateQuizReply(200, envelope({ ...quiz(), questions: [{ ...question(), steps }] }), { previewLimit: 15 }).status).toBe("pass");
  });

  it.each([
    [""], [" \t\n"], [42], [false], [[]], [{}], [null],
    [{ l: "Y = 0.50", c: "" }], [{ label: "Result", content: "  " }],
    [{ c: 42 }], [{ c: false }], [{ c: {} }],
    ["Valid body", { l: "Body missing" }],
  ])("still rejects every blank, malformed or bodyless step: %j", (...steps) => {
    expect(validateQuestion({ ...question(), steps })).toBe("invalid worked steps");
  });
});

describe("daily audit tutor quota evidence", () => {
  it("counts only a structured successful nonempty reply as an answer", () => {
    expect(classifyTutorReply(200, envelope({ reply: "Hint" })).kind).toBe("answered");
    for (const [status, body] of [[500, envelope({ reply: "false answer" })], [200, "malformed"], [200, envelope({})], [200, envelope({ reply: " " })],
      [503, trpcError("SERVICE_UNAVAILABLE")], [200, "TOO_MANY_REQUESTS"], [500, trpcError("TOO_MANY_REQUESTS")]] as const) {
      expect(classifyTutorReply(status, body).kind).toBe("error");
    }
    expect(classifyTutorReply(429, trpcError("TOO_MANY_REQUESTS")).kind).toBe("capped");
  });
  it("requires an actual allowance and actual cap rather than inferring a cap from errors", () => {
    const answered = { kind: "answered" }, capped = { kind: "capped" };
    expect(evaluateTutorSequence([answered, answered, answered, capped], 3).status).toBe("pass");
    expect(evaluateTutorSequence([answered, answered, answered, answered], 3).status).toBe("fail");
    const failed = evaluateTutorSequence([answered, answered, answered, { kind: "error", detail: "HTTP 500" }], 3);
    expect(failed.status).toBe("fail"); expect(failed.detail).toContain("not evidence");
    expect(evaluateTutorSequence([capped, capped, capped, capped], 3).status).toBe("warn");
    expect(evaluateTutorSequence([answered], 3).status).toBe("blocked");
  });
  it("treats anonymous OIT counts as warning candidates and excludes the free beta", () => {
    expect(tutorHistoryAssessment({ overCapIdentities: 1, worst: 7 }, [oit, beta]).status).toBe("warn");
    expect(tutorHistoryAssessment({ overCapIdentities: 1, worst: 7 }, [beta]).status).toBe("skipped");
    expect(tutorHistoryAssessment({ overCapIdentities: 0, worst: 0 }, [oit, beta]).status).toBe("pass");
  });
});

describe("daily audit subprocesses and reports", () => {
  const journeyReport = () => ({ schemaVersion: 2,
    coverage: { plannedChecks: 2, plannedCheckNames: ["Teams DOM", "Jobs DOM"], completedAllPlannedChecks: true },
    summary: { pass: 1, fail: 0, warn: 1, blocked: 0, skipped: 0, expected_auth_gate: 0 },
    results: [{ name: "Teams DOM", status: "warn", detail: "Needs validation", completed: true },
      { name: "Jobs DOM", status: "pass", detail: "Rendered", completed: true }] });
  it("caps each operation to the shared monotonic budget and reserves final-report time", () => {
    let clock = 1000;
    const budget = createAuditBudget(10_000, () => clock, 2000);
    expect(budget.timeoutMs(20_000)).toBe(8000);
    clock += 7000;
    expect(budget.timeoutMs(5000)).toBe(1000);
    expect(budget.snapshot()).toMatchObject({ elapsedMs: 7000, remainingMs: 1000, reserveMs: 2000 });
    clock += 1000;
    expect(() => budget.timeoutMs(100)).toThrow(/deadline/);
    expect(budget.remainingMs()).toBe(0);
  });
  it("writes JSON and Markdown with blocked remainder when the overall deadline is exhausted", async () => {
    const dir = await mkdtemp(join(tmpdir(), "daily-audit-deadline-report-"));
    try {
      const auditUrl = new URL("../scripts/daily-audit.mjs", import.meta.url).href;
      const code = `let calls=0;Object.defineProperty(globalThis,'performance',{value:{now:()=>calls++===0?0:100000}});
        globalThis.fetch=()=>{throw new Error('Network forbidden in offline deadline regression')};
        process.argv=['node','--max-seconds','60','--base-url','http://127.0.0.1:9','--output-dir',${JSON.stringify(dir)}];
        await import(${JSON.stringify(auditUrl)});`;
      const result = await runCommand(process.execPath, ["--input-type=module", "-e", code], {
        cwd: process.cwd(), env: isolatedTestEnv(process.env, dir), logPath: join(dir, "cli.log"), timeoutMs: 5000,
      });
      expect(result.exitCode, result.tail).toBe(2);
      const data = JSON.parse(await readFile(join(dir, "daily-audit.json"), "utf8"));
      expect(data.status).toBe("blocked");
      expect(data.allClean).toBe(false);
      expect(data.coverage.orchestrationCompleted).toBe(true);
      expect(data.coverage.completedAllPlannedChecks).toBe(false);
      expect(data.coverage.deadlineBlockedChecks).toBeGreaterThan(0);
      expect(data.budget.remainingMs).toBe(0);
      expect(await readFile(join(dir, "daily-audit.md"), "utf8")).toContain("Completed all planned checks: **false**");
    } finally { await rm(dir, { recursive: true, force: true }); }
  });
  it("accepts complete browser evidence without turning warnings into passes", () => {
    expect(validateJourneyReport(journeyReport()).map((r: { status: string }) => r.status)).toEqual(["warn", "pass"]);
  });
  it("does not accept a complete targeted subset as the requested full active-course audit", () => {
    const data = { ...journeyReport(), baseUrl: "http://offline.test",
      coverage: { ...journeyReport().coverage, scope: "full-active-route-matrix", activeCoursesInManifest: 2,
        selectedCourseCount: 2, selectedCourseKeys: ["oit", "wpi"], omittedCourseKeys: [] as string[] } };
    const expected = { baseUrl: "http://offline.test", courseKeys: ["oit", "wpi"] };
    expect(validateJourneyReport(data, expected)).toHaveLength(2);
    expect(() => validateJourneyReport(data, { ...expected, baseUrl: "http://other.test" })).toThrow(/target/);
    expect(() => validateJourneyReport(data, { ...expected, courseKeys: ["oit", "missing"] })).toThrow(/manifest/);
    data.coverage.scope = "partial";
    expect(() => validateJourneyReport(data, expected)).toThrow(/manifest/);
    data.coverage.scope = "full-active-route-matrix";
    data.coverage.omittedCourseKeys = ["missing"];
    expect(() => validateJourneyReport(data, expected)).toThrow(/manifest/);
  });
  it.each(["legacy", "missing-result", "duplicate-result", "extra-result", "cancelled", "false-coverage", "summary", "plan", "unknown-status"])(
    "rejects %s browser evidence even when the worker exits zero", (mutation) => {
      const data = journeyReport();
      switch (mutation) {
        case "legacy": data.schemaVersion = 1; break;
        case "missing-result": data.results.pop(); break;
        case "duplicate-result": data.results[1].name = data.results[0].name; break;
        case "extra-result": data.results.push({ ...data.results[0], name: "Unplanned" }); break;
        case "cancelled": data.results[1].completed = false; break;
        case "false-coverage": data.coverage.completedAllPlannedChecks = false; break;
        case "summary": data.summary.pass = 100; break;
        case "plan": data.coverage.plannedCheckNames[1] = "Missing"; break;
        case "unknown-status": data.results[1].status = "unknown"; break;
      }
      expect(() => validateJourneyReport(data)).toThrow();
    });
  it("compares the corresponding immutable identity but never calls a dirty checkout deployed", () => {
    const checkout = { head: "a".repeat(40), sourceSha256: "b".repeat(64), clean: true };
    for (const [releaseKind, release] of [["git-commit", checkout.head], ["source-sha256", checkout.sourceSha256]]) {
      const health = { status: "ok", releaseKind, release };
      expect(evaluateServingReleaseIdentity(health, checkout).status).toBe("pass");
      expect(evaluateServingReleaseIdentity(health, { ...checkout, clean: false }).status).toBe("warn");
      expect(evaluateServingReleaseIdentity({ ...health, release: "c".repeat(release.length) }, checkout).status).toBe("warn");
      expect(evaluateServingReleaseIdentity(health, null).status).toBe("blocked");
    }
    expect(evaluateServingReleaseIdentity({ status: "ok", releaseKind: "git-commit", release: "a".repeat(41) }, checkout).status).toBe("fail");
  });
  it("imports individual browser statuses and rejects malformed or empty results", () => {
    const imported = importJourneyResults({ results: [{ name: "Teams DOM", status: "warn", detail: "Needs validation", screenshot: "teams.png" }] });
    expect(imported[0]).toMatchObject({ name: "Browser: Teams DOM", status: "warn", screenshot: "teams.png" });
    for (const data of [{}, { results: [] }, { results: [{ name: "Teams", status: "skip", detail: "unknown status" }] }]) {
      expect(() => importJourneyResults(data)).toThrow();
    }
  });
  it("never calls warning, blocked or skipped coverage all clean", () => {
    expect(summarizeResults([{ status: "pass" }]).allClean).toBe(true);
    for (const status of ["warn", "blocked", "skipped", "fail"]) expect(summarizeResults([{ status: "pass" }, { status }]).allClean).toBe(false);
    expect(summarizeResults([]).allClean).toBe(false);
    expect(summarizeResults([{ status: "blocked" }]).exitCode).toBe(2);
    expect(summarizeResults([{ status: "fail" }]).exitCode).toBe(1);
  });
  it("keeps full logs with only a bounded in-memory output tail", async () => {
    const dir = await mkdtemp(join(tmpdir(), "daily-audit-log-"));
    try {
      const output = await runCommand(process.execPath, ["-e", "process.stdout.write('x'.repeat(20000))"], {
        cwd: dir, env: isolatedTestEnv(process.env, dir), logPath: join(dir, "child.log"), timeoutMs: 5000, captureBytes: 100,
      });
      expect(output.exitCode).toBe(0); expect(output.tail.length).toBe(100);
      expect((await readFile(output.logPath, "utf8")).length).toBe(20000);
    } finally { await rm(dir, { recursive: true, force: true }); }
  });
  it("bounds child time and output instead of allowing an audit to hang", async () => {
    const dir = await mkdtemp(join(tmpdir(), "daily-audit-timeout-"));
    try {
      const timed = await runCommand(process.execPath, ["-e", "setInterval(() => {}, 1000)"], {
        cwd: dir, env: isolatedTestEnv(process.env, dir), logPath: join(dir, "timeout.log"), timeoutMs: 100,
      });
      expect(timed.timedOut).toBe(true);
      const limited = await runCommand(process.execPath, ["-e", "process.stdout.write('x'.repeat(20000))"], {
        cwd: dir, env: isolatedTestEnv(process.env, dir), logPath: join(dir, "limit.log"), timeoutMs: 5000, maxOutputBytes: 1000,
      });
      expect(limited.outputLimited).toBe(true);
    } finally { await rm(dir, { recursive: true, force: true }); }
  });
  it("preserves group kill escalation after the leader exits", async () => {
    const dir = await mkdtemp(join(tmpdir(), "daily-audit-descendant-"));
    let descendant = 0;
    try {
      const childCode = "process.on('SIGTERM',()=>{});setInterval(()=>{},1000)";
      const leader = `const {spawn}=require('node:child_process');const c=spawn(process.execPath,['-e',${JSON.stringify(childCode)}],{stdio:'ignore'});console.log(c.pid);setInterval(()=>{},1000)`;
      const started = performance.now();
      const result = await runCommand(process.execPath, ["-e", leader], {
        cwd: dir, env: isolatedTestEnv(process.env, dir), logPath: join(dir, "leader.log"), timeoutMs: 400,
      });
      descendant = Number(result.tail.trim());
      expect(result.timedOut).toBe(true);
      expect(descendant).toBeGreaterThan(0);
      expect(performance.now() - started).toBeGreaterThanOrEqual(2300);
      let state = "gone";
      // SIGKILL delivery is asynchronous: allow a bounded kernel state transition,
      // not another escalation interval that would hide an early runner return.
      const stateDeadline = performance.now() + 250;
      do {
        try { state = (await readFile(`/proc/${descendant}/stat`, "utf8")).split(") ")[1].split(" ")[0]; }
        catch { state = "gone"; }
        if (["gone", "Z"].includes(state)) break;
        await new Promise(resolve => setTimeout(resolve, 10));
      } while (performance.now() < stateDeadline);
      expect(["gone", "Z"]).toContain(state);
    } finally {
      if (descendant) try { process.kill(descendant, "SIGKILL"); } catch { /* Already dead. */ }
      await rm(dir, { recursive: true, force: true });
    }
  });
  it("settles the deadline even when an escaped descendant retains captured pipes", async () => {
    const dir = await mkdtemp(join(tmpdir(), "daily-audit-escaped-"));
    let descendant = 0;
    try {
      const worker = "process.on('SIGTERM',()=>{});setTimeout(()=>process.exit(0),4500)";
      const leader = `const {spawn}=require('node:child_process');const c=spawn(process.execPath,['-e',${JSON.stringify(worker)}],{detached:true,stdio:['ignore',1,2]});console.log(c.pid);setInterval(()=>{},1000)`;
      const started = performance.now();
      const result = await runCommand(process.execPath, ["-e", leader], {
        cwd: dir, env: isolatedTestEnv(process.env, dir), logPath: join(dir, "escaped.log"), timeoutMs: 300,
      });
      descendant = Number(result.tail.trim());
      expect(descendant).toBeGreaterThan(0);
      expect(result.timedOut).toBe(true);
      expect(evaluateVitest(result, report()).status).toBe("blocked");
      expect(performance.now() - started).toBeLessThan(3300);
      expect(await readFile(result.logPath, "utf8")).toContain(String(descendant));
    } finally {
      if (descendant) try { process.kill(descendant, "SIGKILL"); } catch { /* Already dead. */ }
      await rm(dir, { recursive: true, force: true });
    }
  }, 8000);
  it("returns blocked evidence on log-open failure instead of hanging forever", async () => {
    const dir = await mkdtemp(join(tmpdir(), "daily-audit-log-error-"));
    try {
      const result = await runCommand(process.execPath, ["-e", "setInterval(()=>{},1000)"], {
        cwd: dir, env: isolatedTestEnv(process.env, dir), logPath: dir, timeoutMs: 1000,
      });
      expect(result.error).toMatch(/Log write failed/);
    } finally { await rm(dir, { recursive: true, force: true }); }
  });
  it("returns spawn failure as unusable command evidence", async () => {
    const dir = await mkdtemp(join(tmpdir(), "daily-audit-spawn-error-"));
    try {
      const result = await runCommand(join(dir, "does-not-exist"), [], {
        cwd: dir, env: isolatedTestEnv(process.env, dir), logPath: join(dir, "spawn.log"), timeoutMs: 1000,
      });
      expect(result.error).toMatch(/ENOENT/);
      expect(result.exitCode).not.toBe(0);
    } finally { await rm(dir, { recursive: true, force: true }); }
  });
});

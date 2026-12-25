import { spawn } from "node:child_process";
import { createWriteStream } from "node:fs";
import { mkdir, readdir } from "node:fs/promises";
import { dirname, isAbsolute, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

export const AUDIT_STATUSES = ["pass", "expected_auth_gate", "fail", "warn", "blocked", "skipped"];

/** Leave time for process-group cleanup and the final report; use a monotonic clock. */
export function createAuditBudget(maxMs, now = () => performance.now(), reserveMs = 5000) {
  if (!Number.isFinite(maxMs) || maxMs <= 0) throw new Error("Invalid audit deadline");
  const start = now();
  const remainingMs = () => Math.max(0, Math.floor(maxMs - (now() - start) - reserveMs));
  return {
    remainingMs,
    timeoutMs(requestedMs) {
      const remaining = remainingMs();
      if (remaining < 1) throw new Error("Overall audit deadline reached; check not executed");
      return Math.min(requestedMs, remaining);
    },
    snapshot: () => ({ maxMs, reserveMs, elapsedMs: Math.max(0, Math.round(now() - start)), remainingMs: remainingMs() }),
  };
}

/** Allowlist, not a blacklist: never forward application, database, email or API secrets. */
export function isolatedTestEnv(parent = process.env, home = "/tmp/echelon-audit-test") {
  const env = {};
  for (const key of ["PATH", "LANG", "LC_ALL", "SYSTEMROOT"]) {
    if (parent[key]) env[key] = parent[key];
  }
  return {
    ...env, HOME: home, TMPDIR: home, TZ: "UTC", CI: "1", NO_COLOR: "1",
    NODE_ENV: "test", DEPLOYMENT_ENV: "test", DOTENV_CONFIG_PATH: "/dev/null",
    JWT_SECRET: "test-only-not-for-production",
    STRIPE_SECRET_KEY: "sk_test_ci_placeholder", STRIPE_WEBHOOK_SECRET: "whsec_ci_placeholder",
    SMTP_HOST: "127.0.0.1", SMTP_PORT: "9", SMTP_USER: "audit@echelon.test",
    SMTP_PASS: "test-only-placeholder", APP_BASE_URL: "http://127.0.0.1:3000",
  };
}

/** Browser commands need the installed cache location, not the caller's HOME or credentials. */
export function isolatedBrowserTestEnv(parent = process.env, home = "/tmp/echelon-audit-test") {
  const browserPath = parent.PLAYWRIGHT_BROWSERS_PATH
    ?? resolve(parent.HOME ?? "/home/ubuntu", ".cache/ms-playwright");
  if (typeof browserPath !== "string" || !isAbsolute(browserPath) || /[\x00-\x1f\x7f]/.test(browserPath)) {
    throw new Error("Playwright browser cache must be an absolute directory path");
  }
  const executable = parent.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  if (executable !== undefined && (typeof executable !== "string" || !isAbsolute(executable) || /[\x00-\x1f\x7f]/.test(executable))) {
    throw new Error("Playwright Chromium executable must be an absolute file path without control characters");
  }
  return { ...isolatedTestEnv(parent, home), PLAYWRIGHT_BROWSERS_PATH: browserPath,
    ...(executable === undefined ? {} : { PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH: executable }) };
}

/** Persist only public throttling diagnostics, never cookies or arbitrary headers. */
export function auditRateLimitHeaders(headers) {
  return Object.fromEntries([...new Headers(headers)].filter(([key]) =>
    key === "retry-after" || /^(?:x-)?ratelimit(?:-[a-z]+)?$/.test(key)));
}

/** Audit-only: serialize each API origin, <=55 starts/minute, and never retry a failure. */
export function createAuditApiThrottle({ budget, now = () => performance.now(), wallNow = Date.now,
  wait = (ms, signal) => sleep(ms, undefined, { signal }) }) {
  const origins = new Map();
  return {
    run(target, operation, { signal } = {}) {
      const url = new URL(target);
      if (!url.pathname.startsWith("/api/")) return operation();
      const state = origins.get(url.origin) ?? { tail: Promise.resolve(), nextAt: 0 };
      origins.set(url.origin, state);
      const result = state.tail.then(async () => {
        signal?.throwIfAborted();
        budget.timeoutMs(1);
        // Recheck after sleep: an early wake must not consume a future slot.
        while (state.nextAt > now()) {
          const delay = Math.ceil(state.nextAt - now());
          if (delay >= budget.remainingMs()) throw new Error("Overall audit deadline reached; API throttle wait not executed");
          await wait(delay, signal);
          signal?.throwIfAborted();
          budget.timeoutMs(1);
        }
        state.nextAt = now() + 1100;
        const response = await operation();
        if (response.status === 429) {
          const headers = auditRateLimitHeaders(response.headers);
          const retry = headers["retry-after"];
          const retryMs = retry == null ? NaN : /^\d+(?:\.\d+)?$/.test(retry.trim())
            ? Number(retry) * 1000 : Date.parse(retry) - wallNow();
          const reset = headers["ratelimit-reset"];
          const resetMs = reset != null && /^\d+(?:\.\d+)?$/.test(reset.trim()) ? Number(reset) * 1000 : NaN;
          const legacy = headers["x-ratelimit-reset"];
          const legacyMs = legacy != null && /^\d+(?:\.\d+)?$/.test(legacy.trim()) ? Number(legacy) * 1000 - wallNow() : NaN;
          const combined = headers.ratelimit?.match(/(?:reset\s*=\s*|\bt\s*=\s*)(\d+)/i);
          const hints = [retryMs, resetMs, legacyMs, combined ? Number(combined[1]) * 1000 : NaN].filter(ms => Number.isFinite(ms) && ms >= 0);
          state.nextAt = Math.max(state.nextAt, now() + (hints.length ? Math.max(...hints) : 60_000));
        }
        return response;
      });
      state.tail = result.catch(() => {});
      return result;
    },
  };
}

const ENGINE_STEP = "Engine and interactive router tests (one bounded worker)";
const ENGINE_SELECTORS = ["server/interactiveContent/engine", "server/interactiveRouter.test.ts", "server/interactiveProgress.router.test.ts"];
const ENGINE_EXCLUDES = ["server/interactiveContent/engine/**", ...ENGINE_SELECTORS.slice(1)];

/** Parse one named step, never the first run scalar elsewhere in the workflow. */
function ciVitestCommand(yaml, name) {
  const steps = yaml.split(/\n(?= {6}- )/).filter(step => step.startsWith(`      - name: ${name}\n`));
  if (steps.length !== 1) throw new Error("Cannot locate CI deterministic Vitest command");
  const fail = () => { throw new Error("Cannot safely parse CI deterministic Vitest command"); };
  const lines = steps[0].split("\n");
  const runs = lines.flatMap((line, i) => /^ {8}run:/.test(line) ? [i] : []);
  if (runs.length !== 1) fail();
  const header = lines[runs[0]];
  let command;
  if (header === "        run: >-") {
    const body = [];
    for (const line of lines.slice(runs[0] + 1)) {
      // Only an unambiguous sibling mapping key can terminate the scalar.
      if (/^ {8}[A-Za-z_][\w-]*:/.test(line)) break;
      // Blank lines, comments and extra indentation alter YAML/shell folding;
      // reject them instead of silently accepting only a prefix of the command.
      if (!/^ {10}\S/.test(line) || line.includes("#")) fail();
      body.push(line.slice(10));
    }
    if (!body.length) fail();
    command = body.join(" ");
  } else if (/^ {8}run: \S/.test(header)) {
    // A plain scalar can also continue on following lines. Do not treat its
    // first line as the whole command unless the next line is a sibling key.
    if (!/^ {8}[A-Za-z_][\w-]*:/.test(lines[runs[0] + 1] ?? "")) fail();
    command = header.slice(13);
  }
  else fail();
  // Recognize only simple shell words. Quoted globs remain literal; unquoted
  // globs, expansions, escapes, comments and control operators fail closed.
  const words = [];
  const token = /(?:[A-Za-z0-9_./=\-]+|'[A-Za-z0-9_./*?\[\]\-]+'|"[A-Za-z0-9_./*?\[\]\-]+")+/gy;
  let pos = 0;
  while (pos < command.length) {
    while (command[pos] === " " || command[pos] === "\t") pos++;
    if (pos === command.length) break;
    token.lastIndex = pos;
    const match = token.exec(command);
    if (!match || (token.lastIndex < command.length && !/[ \t]/.test(command[token.lastIndex]))) fail();
    words.push(match[0].replace(/'([^']*)'|"([^"]*)"/g, (_, single, double) => single ?? double));
    pos = token.lastIndex;
  }
  return { words, lines, runIndex: runs[0] };
}

/** Newly excluded tests must run explicitly, with the same safety boundary. */
export function ciEngineTestSelectors(yaml) {
  const { words, lines, runIndex } = ciVitestCommand(yaml, ENGINE_STEP);
  const expected = ["node", "--max-old-space-size=8192", "--require", "./scripts/test-safety.cjs",
    "./node_modules/vitest/vitest.mjs", "run", "--maxWorkers", "1", "--minWorkers", "1", ...ENGINE_SELECTORS];
  if (JSON.stringify(words) !== JSON.stringify(expected)) throw new Error("CI engine test coverage or guarded worker/heap contract changed");
  // No conditions, continue-on-error, custom shell, NODE_OPTIONS or inherited service credentials.
  const expectedEnv = ["        env:", "          NODE_ENV: test", '          TSX_DISABLE_CACHE: "1"',
    "          JWT_SECRET: test-only-not-for-production"];
  if (runIndex !== 1 || JSON.stringify(lines.slice(-expectedEnv.length)) !== JSON.stringify(expectedEnv)
    || lines.filter(line => /^ {8}[A-Za-z_][\w-]*:/.test(line)).length !== 2) {
    throw new Error("CI engine test step environment or execution restrictions changed");
  }
  return [...ENGINE_SELECTORS];
}

const UNIT_STEP = "Deterministic unit and acceptance tests";

/** The daily audit runs the union. Only remove the one fixed CI flag after
 * proving every shard runs, without accepting arbitrary shell expansions. */
function unshardedUnitWorkflow(yaml) {
  const jobs = yaml.split(/\n(?=  [\w-]+:\n)/).filter(job => job.startsWith("  unit:\n"));
  if (jobs.length !== 1) throw new Error("Missing or ambiguous CI unit job");
  const [config, steps] = jobs[0].split("\n    steps:\n");
  const matrix = config.match(/^  unit:\n    runs-on: ubuntu-latest\n    timeout-minutes: \d+\n    strategy:\n      fail-fast: false\n      matrix:\n        shard: (\["[\d/", ]+\])$/);
  if (!matrix || !steps?.includes("      - name: " + UNIT_STEP + "\n")) throw new Error("Invalid CI shard matrix");
  const shards = JSON.parse(matrix[1]);
  if (shards.length < 2 || shards.some((value, i) => value !== (i + 1) + "/" + shards.length)) {
    throw new Error("Incomplete CI shard matrix");
  }
  const flag = "          --shard=${{ matrix.shard }}\n";
  const unit = steps.split("      - name: " + UNIT_STEP + "\n")[1];
  if (!unit.startsWith("        run: >-\n") || unit.split("\n")[2] + "\n" !== flag) {
    throw new Error("Missing or unexpected CI shard flag");
  }
  return yaml.replace(jobs[0], jobs[0].replace(flag, ""));
}

/** Read the exact generic CI exclusions only after proving the moved group runs. */
export function ciDeterministicExcludes(yaml) {
  ciEngineTestSelectors(yaml);
  const { words, lines, runIndex } = ciVitestCommand(unshardedUnitWorkflow(yaml), UNIT_STEP);
  const fail = () => { throw new Error("Cannot safely parse CI deterministic Vitest command"); };
  const keys = lines.filter(line => /^ {8}\S/.test(line));
  if (runIndex !== 1 || keys.length !== 2 || keys[1] !== "        env:") fail();
  const guarded = ["node", "--require", "./scripts/test-safety.cjs", "./node_modules/vitest/vitest.mjs", "run"];
  const legacy = ["pnpm", "exec", "vitest", "run"];
  const prefix = [guarded, legacy].find(parts => parts.every((part, i) => words[i] === part));
  if (!prefix) fail();
  const excludes = [];
  for (let i = prefix.length; i < words.length; i++) {
    const word = words[i];
    if (word === "--exclude") {
      const value = words[++i];
      if (!value || value.startsWith("-")) fail();
      excludes.push(value);
    } else if (word.startsWith("--exclude=")) {
      const value = word.slice("--exclude=".length);
      if (!value || value.startsWith("-")) fail();
      excludes.push(value);
    } else if (word === "--maxWorkers" || word === "--minWorkers") {
      if (!/^\d+$/.test(words[++i] ?? "")) fail();
    } else if (!/^--(?:maxWorkers|minWorkers)=\d+$/.test(word)) fail();
  }
  if (!excludes.includes("**/*.integration.test.ts") || excludes.length < 2) {
    throw new Error("CI deterministic exclusion list missing or unrecognized");
  }
  if (ENGINE_EXCLUDES.some(pattern => !excludes.includes(pattern))) {
    throw new Error("CI engine test group must be excluded from the generic worker group");
  }
  return [...new Set(excludes)];
}

/** Discover the entire moved CI group, including newly added nested specs. */
export async function discoverEngineTestFiles(root, selectors) {
  if (JSON.stringify(selectors) !== JSON.stringify(ENGINE_SELECTORS)) throw new Error("Unrecognized isolated engine test selectors");
  const names = await readdir(resolve(root, ENGINE_SELECTORS[0]), { recursive: true });
  const files = names.filter(name => /\.(?:test|spec)\.ts$/.test(name)).map(name => `${ENGINE_SELECTORS[0]}/${name}`);
  return [...files, ...ENGINE_SELECTORS.slice(1)].sort();
}

function validEngineFiles(files) {
  return Array.isArray(files) && files.length > 0 && new Set(files).size === files.length
    && files.every(file => typeof file === "string" && !file.split("/").includes("..")
      && (/^server\/interactiveContent\/engine\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.(?:test|spec)\.ts$/.test(file)
        || ENGINE_SELECTORS.slice(1).includes(file)));
}

/**
 * Baseline: parity alone took 272s; 20 completed files totaled 660s before the
 * old 720s group cap. Checkpoint parity separately, without overlapping 8GiB
 * heaps or dropping CI checks. Each command and the overall audit stay bounded.
 */
export function engineTestGroups(files) {
  const parity = "server/interactiveContent/engine/overlayMemory.test.ts";
  if (!validEngineFiles(files) || !files.includes(parity) || ENGINE_SELECTORS.slice(1).some(file => !files.includes(file))) {
    throw new Error("Incomplete or invalid engine test inventory");
  }
  return [
    { name: "unit-engine-parity", files: [parity], timeoutMs: 6 * 60_000 },
    { name: "unit-engine-remaining", files: files.filter(file => file !== parity).sort(), timeoutMs: 12 * 60_000 },
  ];
}

/** Keep the guard first in Node's preloads, as required by the repository Vitest config. */
export function isolatedVitestArgs(root, configPath, excludes, reportPath, engineSelectors = null, engineFiles = null) {
  if (engineSelectors && JSON.stringify(engineSelectors) !== JSON.stringify(ENGINE_SELECTORS)) {
    throw new Error("Unrecognized isolated engine test selectors");
  }
  if (engineFiles && (!engineSelectors || !validEngineFiles(engineFiles))) throw new Error("Invalid isolated engine test files");
  if (engineSelectors && excludes.length) throw new Error("Engine tests must not be excluded");
  return [...(engineSelectors ? ["--max-old-space-size=8192"] : []), "--require", resolve(root, "scripts/test-safety.cjs"), "--import", "tsx", resolve(root, "node_modules/vitest/vitest.mjs"),
    "run", "--config", configPath, "--maxWorkers", engineSelectors ? "1" : "2", "--minWorkers", "1", ...(engineSelectors ? ["--no-file-parallelism"] : []), ...(engineFiles ?? engineSelectors ?? []), ...excludes.flatMap(pattern => ["--exclude", pattern]),
    "--reporter=default", "--reporter=json", `--outputFile.json=${reportPath}`];
}

/** Require one terminal result per planned file, across all non-overlapping groups. */
export function evaluateEngineTestGroups(root, files, attempts) {
  const planned = engineTestGroups(files);
  if (!Array.isArray(attempts) || attempts.length !== planned.length) {
    return { status: "blocked", detail: "Missing engine test group evidence" };
  }
  const evaluations = [];
  const seen = new Set();
  for (const [index, group] of planned.entries()) {
    const attempt = attempts[index];
    if (!attempt || attempt.name !== group.name || JSON.stringify(attempt.files) !== JSON.stringify(group.files)) {
      return { status: "blocked", detail: "Engine group plan does not match executed files" };
    }
    const evaluation = evaluateVitest(attempt.run, attempt.report);
    evaluations.push(evaluation);
    if (["pass", "warn"].includes(evaluation.status)) {
      const actual = attempt.report.testResults.map(suite => suite.name);
      const expected = group.files.map(file => resolve(root, file));
      if (actual.length !== expected.length || new Set(actual).size !== actual.length
        || actual.some(file => !expected.includes(file) || seen.has(file))) {
        return { status: "blocked", detail: "Engine JSON is missing, duplicating or adding planned files" };
      }
      for (const file of actual) seen.add(file);
    }
  }
  const status = evaluations.some(result => result.status === "fail") ? "fail"
    : evaluations.some(result => result.status === "blocked") ? "blocked"
      : evaluations.some(result => result.status === "warn") ? "warn" : "pass";
  return { status, detail: evaluations.map((result, index) => `${planned[index].name}: ${result.detail}`).join("; "),
    plannedFiles: files.length, completedFiles: seen.size };
}

/** Physical keyset identity is deliberately separate from the learner bank ID. */
export function publishedQuestionPage({ bankKey, visibility, betaId = null, lastId = 0 }) {
  if (!Number.isSafeInteger(lastId) || lastId < 0) throw new Error("Invalid physical question cursor");
  if (betaId !== null) return {
    sql: `SELECT certification_questions.id AS rowId, bankItemNumber AS id, module, question, options, correctIndex, explanation, steps
      FROM certification_questions WHERE bankVersionId=? AND contentStatus='beta_approved' AND publicEligibility=1
      AND certification_questions.id>? ORDER BY certification_questions.id LIMIT 500`,
    params: [betaId, lastId],
  };
  if (typeof bankKey !== "string" || !bankKey || typeof visibility?.sql !== "string" || !visibility.sql || !Array.isArray(visibility.params)) {
    throw new Error("Missing authoritative learner visibility filter");
  }
  return {
    sql: `SELECT questions.id AS rowId, questionNum AS id, module, question, options, correctIndex, explanation, steps
      FROM questions WHERE bankKey=? AND (${visibility.sql}) AND questions.id>? ORDER BY questions.id LIMIT 500`,
    params: [bankKey, ...visibility.params, lastId],
  };
}

/** Traverse actual generated SQL, rejecting malformed/non-monotonic page identities. */
export async function scanPublishedQuestions(query, options) {
  let total = 0, invalid = 0, lastId = 0;
  const samples = [];
  while (true) {
    const page = publishedQuestionPage({ ...options, lastId });
    const rows = await query(page.sql, page.params);
    if (!Array.isArray(rows) || rows.length > 500) throw new Error("Invalid question page");
    if (!rows.length) break;
    for (const row of rows) {
      const rowId = Number(row.rowId);
      if (!Number.isSafeInteger(rowId) || rowId <= lastId || total >= 100_000) throw new Error("Question pagination safety limit exceeded");
      lastId = rowId;
      total++;
      let problem;
      try { problem = validateQuestion({ ...row, options: JSON.parse(row.options), steps: row.steps ? JSON.parse(row.steps) : undefined }); }
      catch { problem = "malformed options or worked-steps JSON"; }
      if (problem) { invalid++; if (samples.length < 5) samples.push(`question ${row.id}: ${problem}`); }
    }
  }
  return { total, invalid, samples };
}

/** Stream complete logs to disk, keep only a bounded tail in memory, and finish timeout cleanup before resolving. */
export async function runCommand(command, args, {
  cwd, env, logPath, timeoutMs = 120_000, captureBytes = 16_384, maxOutputBytes = 64 * 1024 * 1024,
}) {
  await mkdir(dirname(logPath), { recursive: true });
  const log = createWriteStream(logPath, { flags: "wx", mode: 0o600 });
  return new Promise(resolve => {
    let tail = Buffer.alloc(0), bytes = 0, timedOut = false, outputLimited = false, error = null;
    let timer, killTimer, stopping = false, settled = false;
    const child = spawn(command, args, { cwd, env, stdio: ["ignore", "pipe", "pipe"], detached: true });
    const groupExists = () => {
      try { process.kill(-child.pid, 0); return true; } catch { return false; }
    };
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      clearTimeout(killTimer);
      let completed = false, flushTimer;
      const complete = () => {
        if (completed) return;
        completed = true;
        clearTimeout(flushTimer);
        resolve({ exitCode: child.exitCode, signal: child.signalCode, timedOut, outputLimited, error, bytes, tail: tail.toString("utf8"), logPath });
      };
      // A failed stream never emits finish; do not strand the audit on EEXIST,
      // ENOSPC or a write error after its child has already been cleaned up.
      if (log.destroyed) complete();
      else {
        log.once("error", complete);
        flushTimer = setTimeout(() => {
          error ??= "Log flush exceeded cleanup deadline; partial evidence only";
          log.destroy();
          complete();
        }, 250);
        log.end(complete);
      }
    };
    const stop = () => {
      if (stopping || settled) return;
      stopping = true;
      try { process.kill(-child.pid, "SIGTERM"); } catch { /* Already closed. */ }
      killTimer = setTimeout(() => {
        try { process.kill(-child.pid, "SIGKILL"); } catch { /* Already closed. */ }
        killTimer = undefined;
        // Escaped process groups may retain the captured pipe descriptors.
        // Settlement cannot depend on close, which waits for their EOF.
        child.stdout.destroy(); child.stderr.destroy();
        finish();
      }, 2000);
    };
    log.on("error", err => {
      error = `Log write failed: ${err.code ?? err.message}`;
      stop();
      // A destroyed log cannot emit drain. Keep consuming child pipes while
      // terminating the group, otherwise close may wait forever on paused I/O.
      child.stdout.resume(); child.stderr.resume();
    });
    timer = setTimeout(() => { timedOut = true; stop(); }, timeoutMs);
    const collect = chunk => {
      if (settled) return;
      bytes += chunk.length;
      if (bytes > maxOutputBytes) {
        if (!outputLimited) { outputLimited = true; stop(); }
        return;
      }
      // Pause both streams when disk is slower than the child, bounding the log buffer too.
      if (!log.destroyed && !log.write(chunk)) {
        child.stdout.pause(); child.stderr.pause();
        log.once("drain", () => { child.stdout.resume(); child.stderr.resume(); });
      }
      tail = Buffer.concat([tail, chunk]);
      if (tail.length > captureBytes) tail = tail.subarray(tail.length - captureBytes);
    };
    child.stdout.on("data", collect); child.stderr.on("data", collect);
    child.on("error", err => { error = `${err.code ?? "spawn"}: ${err.message}`; });
    child.on("close", (exitCode, signal) => {
      // The leader closing does not prove its process group is empty. Preserve
      // timeout escalation for descendants that ignore SIGTERM and detach stdio.
      if (stopping && killTimer && groupExists()) return;
      finish();
    });
  });
}

export function commandProblem(run) {
  if (run.error) return run.error;
  if (run.timedOut) return "Command timed out; partial evidence only";
  if (run.outputLimited) return "Command exceeded the output safety limit; partial evidence only";
  if (run.signal) return `Command terminated by ${run.signal}`;
  return null;
}

export function evaluateVitest(run, report) {
  const problem = commandProblem(run);
  if (problem) return { status: "blocked", detail: problem };
  if (!report || typeof report !== "object" || !Array.isArray(report.testResults)
    || typeof report.success !== "boolean") {
    return { status: "blocked", detail: `No valid full Vitest JSON summary (exit ${run.exitCode})` };
  }
  const assertions = report.testResults.flatMap(suite => Array.isArray(suite.assertionResults) ? suite.assertionResults : []);
  const validStatuses = new Set(["passed", "failed", "pending", "skipped", "todo"]);
  const failedSuites = report.testResults.filter(suite => suite.status === "failed");
  const failed = assertions.filter(test => test.status === "failed").length;
  const passed = assertions.filter(test => test.status === "passed").length;
  const pending = assertions.length - passed - failed;
  if (run.exitCode !== 0 || !report.success || failed || failedSuites.length
    || report.numFailedTestSuites > 0 || report.snapshot?.failure === true) {
    return { status: "fail", detail: `Vitest exit ${run.exitCode}; ${passed} passed, ${failed} failed assertions, ${failedSuites.length} failed files`, failedFiles: failedSuites.map(suite => suite.name) };
  }
  const counters = [report.numTotalTests, report.numPassedTests, report.numFailedTests, report.numPendingTests,
    report.numTotalTestSuites, report.numPassedTestSuites, report.numFailedTestSuites, report.numPendingTestSuites];
  if (counters.some(n => !Number.isInteger(n) || n < 0) || !report.testResults.length || passed + failed === 0
    || report.numTotalTestSuites < report.testResults.length
    || report.numTotalTestSuites !== report.numPassedTestSuites + report.numFailedTestSuites + report.numPendingTestSuites
    || assertions.length !== report.numTotalTests || passed !== report.numPassedTests || failed !== report.numFailedTests
    || pending !== report.numPendingTests + (report.numTodoTests ?? 0)
    || assertions.some(test => !validStatuses.has(test.status))
    || report.testResults.some(suite => !Array.isArray(suite.assertionResults) || !["passed", "pending", "skipped"].includes(suite.status))) {
    return { status: "blocked", detail: "Empty, incomplete or inconsistent Vitest JSON report; no clean result established" };
  }
  return { status: pending ? "warn" : "pass", detail: `${passed} assertions passed; ${pending} pending/skipped/todo`, passed, pending };
}

/** For explicit targeted follow-up by the schedule agent, never silent automatic retries. */
export function combineTestAttempts(first, rerun) {
  if (["fail", "blocked"].includes(first.status) && rerun?.status === "pass") {
    return { status: "warn", detail: `Initial ${first.status}, isolated rerun passed. Flaky or incomplete evidence, not a clean run. ${first.detail}` };
  }
  return first;
}

/** Only accept the actual batched tRPC/SuperJSON envelope, never arbitrary text matches. */
export function parseTrpc(httpStatus, body) {
  let envelope;
  try { envelope = JSON.parse(body); } catch { return { kind: "invalid", detail: `HTTP ${httpStatus}: malformed JSON` }; }
  if (!Array.isArray(envelope) || envelope.length !== 1 || !envelope[0] || typeof envelope[0] !== "object") {
    return { kind: "invalid", detail: `HTTP ${httpStatus}: unknown tRPC envelope` };
  }
  const item = envelope[0];
  if (item.error) {
    const error = item.error.json;
    if (!error || typeof error.data?.code !== "string" || typeof error.message !== "string") {
      return { kind: "invalid", detail: `HTTP ${httpStatus}: unknown tRPC error shape` };
    }
    return { kind: "error", code: error.data.code, httpStatus, detail: `HTTP ${httpStatus}: tRPC ${error.data.code}` };
  }
  if (httpStatus < 200 || httpStatus >= 300) return { kind: "invalid", detail: `Non-success HTTP ${httpStatus}, not an answer` };
  if (!item.result?.data || !Object.hasOwn(item.result.data, "json")) {
    return { kind: "invalid", detail: `HTTP ${httpStatus}: missing tRPC result.data.json` };
  }
  return { kind: "success", data: item.result.data.json };
}

function substantiveLegacyStepLabel(value) {
  if (typeof value !== "string" || !value.trim()) return false;
  const words = value.trim().match(/[A-Za-z0-9]+/g) ?? [];
  return words.length >= 4 && /[0-9=+×÷/]/.test(value);
}

export function validateQuestion(question) {
  if (!question || typeof question !== "object") return "not an object";
  if (!Number.isInteger(question.id) || question.id <= 0) return "invalid bank-scoped question id";
  for (const field of ["module", "question", "explanation"]) {
    if (typeof question[field] !== "string" || !question[field].trim()) return `empty ${field}`;
  }
  if (!Array.isArray(question.options) || question.options.length !== 4
    || question.options.some(option => typeof option !== "string" || !option.trim())) return "invalid four-option structure";
  if (!Number.isInteger(question.correctIndex) || question.correctIndex < 0 || question.correctIndex >= question.options.length) return "invalid correctIndex";
  // Match StepSolution's lossless string-body support. A legacy label is only a body when it contains a substantive calculation.
  if (question.steps != null && (!Array.isArray(question.steps) || question.steps.some(step => typeof step === "string" ? !step.trim() : !step
    || typeof step !== "object" || Array.isArray(step)
    || !((typeof step.c === "string" && step.c.trim()) || (typeof step.content === "string" && step.content.trim()) || substantiveLegacyStepLabel(step.l))))) return "invalid worked steps";
  return null;
}

export function validateQuizReply(httpStatus, body, { previewLimit, isFreeBeta = false }) {
  const parsed = parseTrpc(httpStatus, body);
  if (parsed.kind !== "success") return { status: "fail", detail: parsed.detail };
  const data = parsed.data;
  if (!data || !Array.isArray(data.questions) || !Number.isInteger(data.total)
    || data.total <= 0 || data.total < data.questions.length || data.questions.length === 0) {
    return { status: "fail", detail: "Missing, empty or inconsistent question payload" };
  }
  if (!isFreeBeta && (data.locked !== true || data.trialLimit !== previewLimit || data.questions.length > previewLimit)) {
    return { status: "fail", detail: `Preview contract mismatch: locked=${data.locked}, trialLimit=${data.trialLimit}, received=${data.questions.length}, expected bound=${previewLimit}` };
  }
  const ids = new Set();
  for (const question of data.questions) {
    const problem = validateQuestion(question);
    if (problem) return { status: "fail", detail: `Invalid served question structure: ${problem}` };
    if (ids.has(question.id)) return { status: "fail", detail: "Duplicate question ids in response" };
    ids.add(question.id);
    if (typeof question.isCalc !== "boolean" || typeof question.attemptToken !== "string" || !question.attemptToken) {
      return { status: "fail", detail: "Missing typed calculation flag or issued practice receipt" };
    }
  }
  return { status: "pass", detail: `${data.questions.length} valid questions; published total ${data.total}${isFreeBeta ? "; deliberate free beta, no paid preview cap asserted" : `; locked preview bound ${previewLimit}`}` };
}

export function classifyTutorReply(httpStatus, body) {
  const parsed = parseTrpc(httpStatus, body);
  if (parsed.kind === "error" && parsed.code === "TOO_MANY_REQUESTS" && httpStatus === 429) return { kind: "capped" };
  if (parsed.kind !== "success") return { kind: "error", detail: parsed.detail };
  if (typeof parsed.data?.reply !== "string" || !parsed.data.reply.trim()) return { kind: "error", detail: "Missing or empty tutor reply" };
  return { kind: "answered" };
}

export function evaluateTutorSequence(replies, limit) {
  if (replies.length !== limit + 1) return { status: "blocked", detail: "Incomplete tutor quota sequence" };
  const errors = replies.filter(reply => reply.kind === "error");
  if (errors.length) return { status: "fail", detail: `Tutor response failure, not evidence of an answered over-cap message: ${errors.map(reply => reply.detail).join("; ")}` };
  if (replies.slice(0, limit).some(reply => reply.kind !== "answered")) {
    return { status: "warn", detail: "Quota reached before the expected fresh allowance. Identity freshness or pre-existing usage cannot be established." };
  }
  if (replies[limit].kind === "answered") return { status: "fail", detail: `Observed ${limit + 1} successful replies in the same probe sequence against an expected ${limit}-reply allowance. Identity continuity and root cause require validation.` };
  if (replies[limit].kind !== "capped") return { status: "blocked", detail: "Unknown final tutor outcome" };
  return { status: "pass", detail: `${limit} successful replies followed by a structured TOO_MANY_REQUESTS response; no proxy or identity root cause inferred` };
}

/** Analytics is only a candidate detector: anonymous does not establish unpaid entitlement. */
export function tutorHistoryAssessment({ overCapIdentities, worst }, courses) {
  const eligible = courses.filter(course => course.track === "oit" && !course.isFreeBeta);
  if (!eligible.length) return { status: "skipped", detail: "No active unpaid-OIT-preview courses in registry" };
  if (Number(overCapIdentities) > 0) return { status: "warn", detail: `${overCapIdentities} anonymous OIT candidate identities over the preview cap in the UTC day (maximum ${worst}). Historical tests and paid anonymous entitlement cannot be ruled out. Not a proven defect; beta courses excluded.` };
  return { status: "pass", detail: "No anonymous OIT over-cap candidates in the UTC-day snapshot; beta excluded. This does not prove entitlement or live enforcement." };
}

export function importJourneyResults(report) {
  if (!report || !Array.isArray(report.results) || !report.results.length) throw new Error("Browser runner produced no structured results");
  return report.results.map(result => {
    if (!result || typeof result.name !== "string" || !result.name.trim()
      || !AUDIT_STATUSES.includes(result.status) || typeof result.detail !== "string") throw new Error("Invalid browser result name/status/detail");
    return { ...result, name: `Browser: ${result.name}` };
  });
}

/**
 * Accept browser evidence only when it proves every planned check reached a
 * terminal result. A zero process exit plus one passing result is not a clean
 * browser run if the worker was cut off before the rest of its plan.
 */
export function validateJourneyReport(report, expected = {}) {
  if (!report || report.schemaVersion !== 2 || !report.coverage || typeof report.coverage !== "object") {
    throw new Error("Browser runner report has an unsupported or missing completeness schema");
  }
  const coverage = report.coverage;
  if (expected.baseUrl && report.baseUrl !== expected.baseUrl) {
    throw new Error("Browser runner report target does not match the requested origin");
  }
  if (expected.courseKeys) {
    const keys = coverage.selectedCourseKeys;
    if (coverage.scope !== "full-active-route-matrix"
      || coverage.activeCoursesInManifest !== expected.courseKeys.length
      || coverage.selectedCourseCount !== expected.courseKeys.length
      || !Array.isArray(keys) || keys.length !== expected.courseKeys.length
      || new Set(keys).size !== keys.length
      || keys.some(key => !expected.courseKeys.includes(key))
      || !Array.isArray(coverage.omittedCourseKeys) || coverage.omittedCourseKeys.length) {
      throw new Error("Browser runner did not cover the requested active-course manifest");
    }
  }
  if (!Number.isSafeInteger(coverage.plannedChecks) || coverage.plannedChecks < 1
    || !Array.isArray(coverage.plannedCheckNames)
    || coverage.plannedCheckNames.length !== coverage.plannedChecks
    || coverage.plannedCheckNames.some(name => typeof name !== "string" || !name.trim())
    || new Set(coverage.plannedCheckNames).size !== coverage.plannedChecks
    || coverage.completedAllPlannedChecks !== true) {
    throw new Error("Browser runner did not establish complete planned-check coverage");
  }
  const imported = importJourneyResults(report);
  const actualNames = report.results.map(result => result?.name);
  if (actualNames.length !== coverage.plannedChecks
    || new Set(actualNames).size !== actualNames.length
    || actualNames.some(name => typeof name !== "string")
    || [...actualNames].sort().join("\0") !== [...coverage.plannedCheckNames].sort().join("\0")
    || report.results.some(result => result.completed !== true)) {
    throw new Error("Browser runner report is missing, duplicating, or leaving planned checks incomplete");
  }
  if (!report.summary || typeof report.summary !== "object") {
    throw new Error("Browser runner report has no status summary");
  }
  for (const status of AUDIT_STATUSES) {
    const actual = report.results.filter(result => result.status === status).length;
    if (report.summary[status] !== actual) {
      throw new Error("Browser runner status summary does not match individual results");
    }
  }
  return imported;
}

function validRelease(releaseKind, release) {
  return releaseKind === "git-commit"
    ? /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i.test(release ?? "")
    : releaseKind === "source-sha256" && /^[a-f0-9]{64}$/i.test(release ?? "");
}

/** Compare the public immutable serving marker to both checkout identities. */
export function evaluateServingReleaseIdentity(health, checkout) {
  if (!health || health.status !== "ok" || !validRelease(health.releaseKind, health.release)) {
    return { status: "fail", detail: "Production health did not expose a valid immutable serving identity" };
  }
  if (!checkout || !/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i.test(checkout.head ?? "")
    || !/^[a-f0-9]{64}$/i.test(checkout.sourceSha256 ?? "")) {
    return { status: "blocked", detail: "Checkout commit and functional-source identities were not both established" };
  }
  const expected = health.releaseKind === "git-commit" ? checkout.head : checkout.sourceSha256;
  if (health.release.toLowerCase() !== expected.toLowerCase()) {
    return { status: "warn", detail: `${health.releaseKind}: ${health.release}. Observed serving identity differs from this checkout's expected ${expected}; local checkout is not deployment evidence.` };
  }
  if (checkout.clean !== true) {
    return { status: "warn", detail: `${health.releaseKind}: ${health.release}. Marker matches, but the checkout has uncommitted changes; this does not establish deployment of local changes.` };
  }
  return { status: "pass", detail: `${health.releaseKind}: ${health.release}. Observed serving identity matches this clean checkout's corresponding immutable identity.` };
}

export function summarizeResults(results) {
  const counts = Object.fromEntries(AUDIT_STATUSES.map(status => [status, results.filter(result => result.status === status).length]));
  const allClean = results.length > 0 && results.every(result => result.status === "pass");
  return { counts, allClean, status: counts.fail ? "fail" : counts.blocked ? "blocked" : allClean ? "pass" : "warn",
    exitCode: counts.fail ? 1 : counts.blocked ? 2 : 0 };
}

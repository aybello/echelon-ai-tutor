import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import mysql from "mysql2/promise";
import { BLOG_TOPICS, parseModelArticle, validateArticle, type GeneratedArticle } from "./blogAutomation";
import {
  BLOG_RECOVERY, blogRecoveryDigest, recoverBlogDraft,
  type RecoveryDependencies, type RecoveryRow,
} from "./blogRecovery";
import type { BlogModelResponse } from "./blogModel";

// Keep the real validator, but make accidental provider/source/scheduler calls fail closed.
vi.mock("./_core/outboundHttp", () => ({
  serviceFetch: vi.fn(() => { throw new Error("Live HTTP forbidden in recovery integration tests"); }),
  requireServiceSuccess: vi.fn(() => { throw new Error("Live HTTP forbidden in recovery integration tests"); }),
}));
vi.mock("./_core/heartbeat", () => ({
  createHeartbeatJob: vi.fn(() => { throw new Error("Scheduler forbidden in recovery integration tests"); }),
  listHeartbeatJobs: vi.fn(() => { throw new Error("Scheduler forbidden in recovery integration tests"); }),
  updateHeartbeatJob: vi.fn(() => { throw new Error("Scheduler forbidden in recovery integration tests"); }),
}));

// Run only with the repository's sanitized test-safety.cjs preload and an isolated schema.
// This file creates no schema/migrations and never opens a real recovery journal.
const suite = process.env.BLOG_INTEGRATION_TEST_DB === "1" ? describe : describe.skip;
const NOW = new Date("2026-12-02T18:00:00Z");
const topic = structuredClone(BLOG_TOPICS[0]);
const RESPONSE_ID = "resp_fixture_recovery_integration";
const TRIGGER = "fixture_blog_draft_recovery_update";
const JOURNAL = `${BLOG_RECOVERY.journalRoot}/fixture-integration.json`;
const EXTRA_SLUG = "fixture-recovery-existing";
let pool: mysql.Pool;
let disposableSchemaVerified = false;

function fixtureRow(): RecoveryRow {
  return {
    id: BLOG_RECOVERY.id, runKey: BLOG_RECOVERY.runKey, status: "failed",
    progress: JSON.stringify({
      phase: "draft-poll", revision: 0, responseId: RESPONSE_ID, topic,
      research: topic.sources.map(source => ({ source, text: "Saved historical fixture research, not refreshed." })),
    }),
    weeklyTaskUid: "weekly_fixture_recovery", workerTaskUid: "worker_fixture_recovery",
    claimToken: null, leaseUntil: null, attempts: 7,
    lastError: 'Blog step failed: {"phase":"draft-poll","service":"workflow","kind":"unexpected"}',
    startedAt: "2026-11-02 14:00:00", updatedAt: "2026-11-02 14:02:00",
  };
}

function fixtureArticle(): GeneratedArticle {
  const paragraphs = Array.from({ length: 24 }, (_, index) =>
    `<p>Operators need a practical process for reviewing official requirements and documenting each decision carefully. This section explains a useful step ${index + 1} without inventing regulatory facts, fees, dates, or unsupported claims. Candidates should verify changing details with the certifying authority and keep accurate records for their own application.</p>`
  ).join("");
  return {
    title: `${topic.workingTitle}: A Practical Guide`,
    excerpt: "A practical, source-grounded guide for operators who want to understand the official process, organize their records, and plan the next certification step.",
    content: `<p>This guide turns official information into an organized plan.</p><h2>Understand the official framework</h2>${paragraphs}<h2>Build your checklist</h2><p>Use <a href="${topic.internalLinks[0].href}">${topic.internalLinks[0].label}</a> to continue.</p><h2>Verify changing details</h2><p>Review <a href="${topic.internalLinks[1].href}">${topic.internalLinks[1].label}</a> before acting.</p><h2>Plan the next step</h2><p>Compare <a href="${topic.internalLinks[2].href}">${topic.internalLinks[2].label}</a> and confirm requirements.</p>`
      + topic.sources.map(source => `<p>Confirm with <a href="${source.url}">${source.label}</a>.</p>`).join(""),
    metaTitle: "Ontario Operator Exam Results: Practical Guide",
    metaDescription: "Understand how to organize Ontario operator certification decisions, verify current official requirements, and build a practical preparation plan.",
    tags: ["Ontario", "Operators", "Certification"],
  };
}
function fixtureResponse(): BlogModelResponse {
  return { id: RESPONSE_ID, status: "completed", output: [{ type: "message", content: [
    { type: "output_text", text: JSON.stringify(fixtureArticle()) },
  ] }] };
}
const freshText = (url: string) => `Fresh deterministic official fixture for ${url}. ` + "Check requirements and keep accurate application records. ".repeat(24);

async function readRuns(): Promise<RecoveryRow[]> {
  const [rows] = await pool.query("SELECT * FROM blog_automation_runs");
  return rows as RecoveryRow[];
}
async function snapshot() {
  const [posts] = await pool.query("SELECT * FROM blog_posts ORDER BY id");
  const [archives] = await pool.query("SELECT * FROM blog_automation_run_archives ORDER BY id");
  return { runs: await readRuns(), posts, archives };
}
async function cleanFixtures() {
  await pool.query(`DROP TRIGGER IF EXISTS ${TRIGGER}`);
  await pool.execute("DELETE FROM blog_automation_runs WHERE id = ?", [BLOG_RECOVERY.id]);
  await pool.execute("DELETE FROM blog_posts WHERE slug IN (?, ?)", [topic.slug, EXTRA_SLUG]);
}
async function seedPost(kind: string) {
  await pool.execute(
    "INSERT INTO blog_posts (slug, title, excerpt, content, tags, published, publishedAt, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)",
    [kind === "duplicate slug" ? topic.slug : EXTRA_SLUG,
      kind === "duplicate title" ? fixtureArticle().title : "Fixture unrelated mechanical maintenance checklist",
      "Isolated offline fixture", "<p>Isolated offline fixture.</p>",
      kind === "recent automated" ? "Ontario, Automated Article" : null,
      "2026-10-01 10:00:00", kind === "recent automated" ? "2026-12-01 10:00:00" : "2026-10-01 10:00:00", "2026-10-01 10:00:00"],
  );
}

async function withHarness<T>(run: (h: Harness) => Promise<T>): Promise<T> {
  const raw = await pool.getConnection();
  try {
    await raw.query("SET SESSION innodb_lock_wait_timeout = 3");
    const before = (await readRuns())[0];
    const events: string[] = [];
    const journals: Array<{ file: string; payload: any }> = [];
    // These spies delegate every transaction, lock, SELECT, CAS UPDATE and COMMIT to MySQL.
    const connection = {
      query: vi.fn(async (query: string, values?: any[]) => {
        events.push(query);
        return raw.query(query, values);
      }),
      execute: vi.fn(async (query: string, values?: any[]) => {
        events.push("update");
        return raw.execute(query, values);
      }),
      beginTransaction: vi.fn(async () => { events.push("begin"); await raw.beginTransaction(); }),
      rollback: vi.fn(async () => { events.push("rollback"); await raw.rollback(); }),
      commit: vi.fn(async () => { events.push("commit"); await raw.commit(); }),
    };
    const deps: RecoveryDependencies = {
      connection, topic, now: () => new Date(NOW), assertWritable: vi.fn(),
      retrieve: vi.fn(async () => { events.push("retrieve"); return fixtureResponse(); }),
      fetchSource: vi.fn(async source => freshText(source.url)),
      parseArticle: vi.fn(response => parseModelArticle(response.output![0].content![0].text!)),
      validateArticle: vi.fn(validateArticle),
      // Model the durable-journal boundary, without writing into the authoritative journal directory.
      saveJournal: vi.fn(async (file, payload) => {
        expect(connection.execute).not.toHaveBeenCalled();
        expect(await readRuns()).toEqual([before]);
        journals.push({ file, payload: structuredClone(payload) });
        events.push("journal-complete");
      }),
      independentRead: vi.fn(async () => { events.push("independent-read"); return readRuns(); }),
    };
    return await run({ before, connection, deps, events, journals,
      options: { apply: true, expectedSha256: blogRecoveryDigest(before), journalFile: JOURNAL } });
  } finally {
    try { await raw.rollback(); } finally { raw.release(); }
  }
}
type Harness = {
  before: RecoveryRow;
  connection: {
    query: ReturnType<typeof vi.fn<(query: string, values?: any[]) => Promise<any>>>;
    execute: ReturnType<typeof vi.fn<(query: string, values?: any[]) => Promise<any>>>;
    beginTransaction: ReturnType<typeof vi.fn<() => Promise<void>>>;
    rollback: ReturnType<typeof vi.fn<() => Promise<void>>>;
    commit: ReturnType<typeof vi.fn<() => Promise<void>>>;
  };
  deps: RecoveryDependencies;
  events: string[];
  journals: Array<{ file: string; payload: any }>;
  options: { apply: boolean; expectedSha256: string; journalFile: string };
};
function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>(done => { resolve = done; });
  return { promise, resolve };
}
async function bounded(promise: Promise<unknown>) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([promise, new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("Fixture synchronization deadline exceeded")), 2_000);
    })]);
  } finally { if (timer) clearTimeout(timer); }
}

suite("blog draft recovery with an explicitly disposable offline MySQL database", () => {
  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL!);
    const syntheticCi = process.env.CI === "1" && url.hostname === "127.0.0.1" && url.port === "3306"
      && url.pathname === "/echelon_ci" && url.username === "root" && url.password === "root";
    if (url.protocol !== "mysql:" || url.search || url.hash || !syntheticCi
      || process.env.EXTERNAL_DATABASE_URL || process.env.DATABASE_CUTOVER_USE_EXTERNAL_TARGET
      || process.env.DATABASE_CUTOVER_TARGET_DATABASE || process.env.EXTERNAL_DATABASE_CA
      || process.env.ECHELON_TEST_DATABASE !== "I_UNDERSTAND_THIS_IS_A_DISPOSABLE_LOCAL_DATABASE") {
      throw new Error("Blog recovery tests require the designated isolated local disposable CI database");
    }
    // Raw MySQL timestamp strings are part of admissibility and the exact full-row digest.
    pool = mysql.createPool({ uri: url.toString(), connectionLimit: 8, timezone: "Z", dateStrings: true });
    const [runs] = await pool.query("SELECT * FROM blog_automation_runs");
    const [posts] = await pool.query("SELECT * FROM blog_posts");
    await pool.query("SELECT id FROM blog_automation_run_archives LIMIT 1");
    // Fail without deleting anything if this is not the parent's isolated, empty fixture schema.
    expect(runs).toEqual([]);
    expect(posts).toEqual([]);
    disposableSchemaVerified = true;
  });
  beforeEach(async () => {
    if (!disposableSchemaVerified) throw new Error("Disposable schema has not been verified");
    await cleanFixtures();
    const row = fixtureRow();
    const columns = Object.keys(row);
    await pool.execute(`INSERT INTO blog_automation_runs (${columns.map(column => `\`${column}\``).join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`, Object.values(row) as Array<string | number | null>);
  });
  afterAll(async () => {
    if (!pool) return;
    try { if (disposableSchemaVerified) await cleanFixtures(); } finally { await pool.end(); }
  });

  it("plans with zero database/journal writes and returns the exact digest of raw timestamp/progress bytes", async () => {
    const before = await snapshot();
    await withHarness(async h => {
      expect(h.before).toEqual(fixtureRow());
      expect(typeof h.before.startedAt).toBe("string");
      expect(typeof h.before.updatedAt).toBe("string");
      expect(fixtureArticle().content.replace(/<[^>]*>/g, " ").split(/\s+/).filter(Boolean).length).toBeGreaterThanOrEqual(900);
      expect(fixtureArticle().content.match(/<h2>/g)).toHaveLength(4);
      const result = await recoverBlogDraft(h.deps);
      expect(result).toMatchObject({ outcome: "read-only-plan", changed: false,
        expectedSha256: blogRecoveryDigest(h.before), nextPhase: "review-submit", approved: false, revision: 0 });
      expect(h.connection.execute).not.toHaveBeenCalled();
      expect(h.connection.commit).not.toHaveBeenCalled();
      expect(h.deps.saveJournal).not.toHaveBeenCalled();
      expect(h.deps.assertWritable).not.toHaveBeenCalled();
      expect(h.deps.retrieve).toHaveBeenCalledWith(RESPONSE_ID, expect.any(AbortSignal));
      expect(h.deps.fetchSource).toHaveBeenCalledTimes(2);
      expect(h.deps.validateArticle).toHaveBeenCalledTimes(1);
      expect(JSON.stringify(result)).not.toContain(RESPONSE_ID);
    });
    expect(await snapshot()).toEqual(before);
  });

  it("requires the exact digest before retrieval or any write", async () => {
    const before = await snapshot();
    await withHarness(async h => {
      await expect(recoverBlogDraft(h.deps, { ...h.options, expectedSha256: "0".repeat(64) }))
        .rejects.toMatchObject({ name: "RecoveryStopped" });
      expect(h.deps.retrieve).not.toHaveBeenCalled();
      expect(h.deps.saveJournal).not.toHaveBeenCalled();
      expect(h.connection.execute).not.toHaveBeenCalled();
      expect(h.connection.commit).not.toHaveBeenCalled();
    });
    expect(await snapshot()).toEqual(before);
  });

  it("journals before the real CAS write, commits pending review without approval, and preserves bindings/error/attempts", async () => {
    const original = await snapshot();
    await withHarness(async h => {
      await expect(recoverBlogDraft(h.deps, h.options)).resolves.toMatchObject({
        outcome: "committed-independently-verified", changed: true, nextPhase: "review-submit",
      });
      expect(h.events.indexOf("journal-complete")).toBeLessThan(h.events.indexOf("update"));
      expect(h.events.indexOf("commit")).toBeLessThan(h.events.indexOf("independent-read"));
      expect(h.connection.execute).toHaveBeenCalledTimes(1);
      expect(h.connection.commit).toHaveBeenCalledTimes(1);
      expect(h.deps.independentRead).toHaveBeenCalledTimes(1);
      const [after] = await readRuns();
      expect(after).toMatchObject({ ...h.before, status: "pending", progress: expect.any(String),
        startedAt: "2026-12-02 18:00:00", updatedAt: expect.any(String) });
      expect(after).toEqual({ ...h.before, status: "pending", progress: after.progress,
        startedAt: "2026-12-02 18:00:00", updatedAt: after.updatedAt });
      const progress = JSON.parse(after.progress as string);
      expect(Object.keys(progress).sort()).toEqual(["article", "phase", "research", "revision", "topic"]);
      expect(progress).toMatchObject({ phase: "review-submit", revision: 0, topic });
      for (const key of ["approved", "responseId", "submissionPending", "submissionNotSent", "issues"]) {
        expect(progress).not.toHaveProperty(key);
      }
      expect(progress.research).toEqual(topic.sources.map(source => ({ source, text: freshText(source.url) })));
      for (const source of topic.sources) {
        expect(h.deps.fetchSource).toHaveBeenCalledWith(source, expect.any(AbortSignal));
        expect(progress.article.content).not.toContain(`href="${source.url}"`);
      }
      for (const link of topic.internalLinks) expect(progress.article.content).toContain(`href="${link.href}"`);
      expect(h.deps.validateArticle).toHaveBeenCalledTimes(2);
      expect(h.journals).toHaveLength(1);
      expect(h.journals[0]).toMatchObject({ file: JOURNAL, payload: {
        version: BLOG_RECOVERY.version, phase: "prepared", before: h.before,
        expectedSha256: blogRecoveryDigest(h.before), response: fixtureResponse(),
        originalArticle: fixtureArticle(), freshResearch: progress.research,
        validatedArticle: progress.article,
      } });
      const [query, values] = h.connection.execute.mock.calls[0];
      for (const column of Object.keys(h.before)) expect(query).toContain(`BINARY \`${column}\` <=> BINARY ?`);
      expect(values!.slice(3)).toEqual(Object.values(h.before));
      const afterSnapshot = await snapshot();
      expect(afterSnapshot.posts).toEqual(original.posts);
      expect(afterSnapshot.archives).toEqual(original.archives);
    });
  });

  it("denies replay without another retrieval, journal, update, or budget reset", async () => {
    await withHarness(async h => {
      await recoverBlogDraft(h.deps, h.options);
      const applied = await snapshot();
      await expect(recoverBlogDraft(h.deps, h.options)).rejects.toMatchObject({ name: "RecoveryStopped" });
      expect(await snapshot()).toEqual(applied);
      expect(h.deps.retrieve).toHaveBeenCalledTimes(1);
      expect(h.deps.saveJournal).toHaveBeenCalledTimes(1);
      expect(h.connection.execute).toHaveBeenCalledTimes(1);
      expect(h.connection.commit).toHaveBeenCalledTimes(1);
    });
  });

  it("leaves the complete database unchanged when the journal boundary fails", async () => {
    const before = await snapshot();
    await withHarness(async h => {
      h.deps.saveJournal = vi.fn(async () => { throw new Error("Fixture journal fsync failure"); });
      await expect(recoverBlogDraft(h.deps, h.options)).rejects.toThrow("rollback acknowledged");
      expect(h.deps.saveJournal).toHaveBeenCalledTimes(1);
      expect(h.connection.execute).not.toHaveBeenCalled();
      expect(h.connection.commit).not.toHaveBeenCalled();
    });
    expect(await snapshot()).toEqual(before);
  });

  it.each(["weeklyTaskUid", "workerTaskUid", "attempts", "lastError", "progress", "startedAt", "updatedAt"])(
    "rejects a concurrent full-row digest change to %s under the MySQL lock", async column => {
      await withHarness(async h => {
        let raced: Awaited<ReturnType<typeof snapshot>> | undefined;
        h.deps.retrieve = vi.fn(async () => {
          const value = column === "attempts" ? Number(h.before.attempts) + 1
            : column === "progress" ? `${h.before.progress} `
            : column === "startedAt" || column === "updatedAt" ? "2026-11-02 14:03:00"
            : `${h.before[column]}_changed`;
          // Freeze updatedAt for other mutations, proving each individual field participates.
          if (column === "updatedAt") {
            await pool.execute("UPDATE blog_automation_runs SET updatedAt = ? WHERE id = ?", [value, BLOG_RECOVERY.id]);
          } else {
            await pool.execute(`UPDATE blog_automation_runs SET \`${column}\` = ?, updatedAt = ? WHERE id = ?`,
              [value, h.before.updatedAt as string, BLOG_RECOVERY.id]);
          }
          raced = await snapshot();
          return fixtureResponse();
        });
        await expect(recoverBlogDraft(h.deps, h.options)).rejects.toMatchObject({ name: "RecoveryStopped" });
        expect(raced).toBeDefined();
        expect(await snapshot()).toEqual(raced);
        expect(h.deps.saveJournal).not.toHaveBeenCalled();
        expect(h.connection.execute).not.toHaveBeenCalled();
        expect(h.connection.commit).not.toHaveBeenCalled();
        expect(h.connection.query).toHaveBeenCalledWith("SELECT * FROM blog_automation_runs FOR UPDATE");
      });
    },
  );

  it("rolls back a trigger-rejected real UPDATE, retaining only the prepared journal evidence", async () => {
    const before = await snapshot();
    await pool.query(`CREATE TRIGGER ${TRIGGER} BEFORE UPDATE ON blog_automation_runs FOR EACH ROW
      BEGIN IF NEW.status = 'pending' THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'fixture draft recovery update failure'; END IF; END`);
    try {
      await withHarness(async h => {
        await expect(recoverBlogDraft(h.deps, h.options)).rejects.toThrow("rollback acknowledged");
        expect(h.connection.execute).toHaveBeenCalledTimes(1);
        expect(h.connection.commit).not.toHaveBeenCalled();
        expect(h.journals).toHaveLength(1);
        expect(h.journals[0].payload.before).toEqual(h.before);
        expect(h.events.indexOf("journal-complete")).toBeLessThan(h.events.indexOf("update"));
      });
      expect(await snapshot()).toEqual(before);
    } finally { await pool.query(`DROP TRIGGER IF EXISTS ${TRIGGER}`); }
  });

  it.each(["duplicate slug", "duplicate title", "recent automated"])(
    "rechecks current posts for %s after retrieval and before journal/write", async kind => {
      await withHarness(async h => {
        let raced: Awaited<ReturnType<typeof snapshot>> | undefined;
        h.deps.retrieve = vi.fn(async () => {
          await seedPost(kind);
          raced = await snapshot();
          return fixtureResponse();
        });
        await expect(recoverBlogDraft(h.deps, h.options)).rejects.toMatchObject({ name: "RecoveryStopped" });
        expect(raced).toBeDefined();
        expect(await snapshot()).toEqual(raced);
        expect(h.deps.fetchSource).toHaveBeenCalledTimes(2);
        expect(h.connection.query).toHaveBeenCalledWith("SELECT slug, title, tags, createdAt FROM blog_posts FOR UPDATE");
        if (kind === "duplicate title") {
          expect(h.deps.validateArticle).toHaveBeenLastCalledWith(expect.any(Object), topic, [fixtureArticle().title]);
        }
        expect(h.deps.saveJournal).not.toHaveBeenCalled();
        expect(h.connection.execute).not.toHaveBeenCalled();
        expect(h.connection.commit).not.toHaveBeenCalled();
      });
    },
  );

  it.each(["unavailable", "too short", "too long"])("fails closed when a current official source is %s", async defect => {
    const before = await snapshot();
    await withHarness(async h => {
      h.deps.fetchSource = vi.fn(async () => {
        if (defect === "unavailable") throw new Error("Offline fixture source failure");
        return defect === "too short" ? "short" : "x".repeat(9001);
      });
      await expect(recoverBlogDraft(h.deps, h.options)).rejects.toMatchObject({ name: "RecoveryStopped" });
      expect(h.deps.saveJournal).not.toHaveBeenCalled();
      expect(h.connection.execute).not.toHaveBeenCalled();
      expect(h.connection.commit).not.toHaveBeenCalled();
    });
    expect(await snapshot()).toEqual(before);
  });

  it("allows exactly one concurrent commit and makes the competing connection wait for the row lock", async () => {
    await withHarness(async first => withHarness(async second => {
      const bothRetrieved = deferred(), releaseRetrieval = deferred();
      const bothLockAttempts = deferred(), journalReached = deferred(), releaseJournal = deferred();
      let retrieved = 0, lockAttempts = 0, locksAcquired = 0;
      for (const h of [first, second]) {
        h.deps.retrieve = vi.fn(async () => {
          if (++retrieved === 2) bothRetrieved.resolve();
          await releaseRetrieval.promise;
          return fixtureResponse();
        });
        const query = h.connection.query.getMockImplementation()!;
        h.connection.query.mockImplementation(async (text, values) => {
          const isLock = text === "SELECT * FROM blog_automation_runs FOR UPDATE";
          if (isLock && ++lockAttempts === 2) bothLockAttempts.resolve();
          const result = await query(text, values);
          if (isLock) locksAcquired++;
          return result;
        });
        const saveJournal = h.deps.saveJournal;
        h.deps.saveJournal = vi.fn(async (file, payload) => {
          await saveJournal(file, payload);
          journalReached.resolve();
          await releaseJournal.promise;
        });
      }
      // Attach rejection handlers immediately: the losing apply is an expected rejection.
      const outcomes = Promise.allSettled([
        recoverBlogDraft(first.deps, first.options), recoverBlogDraft(second.deps, second.options),
      ]);
      try {
        await bounded(bothRetrieved.promise);
        releaseRetrieval.resolve();
        await bounded(journalReached.promise);
        await bounded(bothLockAttempts.promise);
        expect(lockAttempts).toBe(2);
        expect(locksAcquired).toBe(1);
        expect(first.connection.execute.mock.calls.length + second.connection.execute.mock.calls.length).toBe(0);
        releaseJournal.resolve();
        const results = await outcomes;
        expect(results.filter(result => result.status === "fulfilled")).toHaveLength(1);
        expect(results.filter(result => result.status === "rejected")).toEqual([
          expect.objectContaining({ reason: expect.objectContaining({ name: "RecoveryStopped" }) }),
        ]);
        const winner = results.find(result => result.status === "fulfilled");
        expect(winner).toMatchObject({ value: { outcome: "committed-independently-verified", changed: true } });
        expect(first.connection.execute.mock.calls.length + second.connection.execute.mock.calls.length).toBe(1);
        expect(first.connection.commit.mock.calls.length + second.connection.commit.mock.calls.length).toBe(1);
        expect(first.journals.length + second.journals.length).toBe(1);
        expect(first.deps.independentRead).toHaveBeenCalledTimes(first.connection.commit.mock.calls.length);
        expect(second.deps.independentRead).toHaveBeenCalledTimes(second.connection.commit.mock.calls.length);
        const [after] = await readRuns();
        expect(after.status).toBe("pending");
        expect(after.startedAt).toBe("2026-12-02 18:00:00");
        expect(after.attempts).toBe(first.before.attempts);
        expect(JSON.parse(after.progress as string)).toMatchObject({ phase: "review-submit", revision: 0 });
        expect(JSON.parse(after.progress as string)).not.toHaveProperty("approved");
        const [posts] = await pool.query("SELECT * FROM blog_posts");
        expect(posts).toEqual([]);
      } finally {
        releaseRetrieval.resolve();
        releaseJournal.resolve();
        await outcomes;
      }
    }));
  }, 10_000);
});

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { sql } from "drizzle-orm";
import { blogPosts } from "../drizzle/schema";
import { claimBlogStep, enqueueWeeklyBlog } from "./blogWorkflowStore";
import { BLOG_TOPICS, type BlogPostInsert } from "./blogAutomation";
import type { BlogProgress } from "./blogWorkflow";
const state = vi.hoisted(() => ({ db: null as any, frozen: false }));
vi.mock("./db", () => ({ getDb: async () => state.db }));
vi.mock("./_core/databaseCutover", () => ({ databaseWritesFrozen: () => state.frozen }));
const suite = process.env.BLOG_INTEGRATION_TEST_DB === "1" ? describe : describe.skip;
let pool: mysql.Pool;
const NOW = new Date("2037-10-05T14:00:00Z");
const topic = { ...BLOG_TOPICS[0], slug: "fixture-approved-blog" };
const post: BlogPostInsert = { slug: topic.slug, title: "Isolated fixture article", excerpt: "Fictional test data", content: "<p>Fictional data only.</p>", tags: "Automated Article", published: 1, publishedAt: new Date(), metaTitle: "Fixture article", metaDescription: "Fixture metadata", readingTimeMinutes: 4 };
const approved = { phase: "publish", topic, article: {}, research: [], revision: 0, approved: true } as unknown as BlogProgress;
const definitelyUnsent = {
  phase: "draft-submit", revision: 0, submissionPending: true, submissionNotSent: true, topic,
  research: [{ source: { url: "https://example.test" }, text: "Private fixture source text" }],
};
const definitelyUnsentError = 'Blog step failed: {"phase":"draft-submit","service":"openai","kind":"missing_credential"}';
async function seedDefinitelyUnsentRun() {
  await state.db.execute(sql`INSERT INTO blog_automation_runs (id, runKey, status, progress, attempts, lastError, startedAt, updatedAt)
    VALUES ('weekly-echelon-blog', 'weekly:2037-10-05', 'failed', ${JSON.stringify(definitelyUnsent)}, 4, ${definitelyUnsentError}, '2037-10-05 14:01:00', '2037-10-05 14:12:00')`);
}
suite("durable blog with an explicitly disposable database", () => {
  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL!);
    const assignedAudit = url.hostname === "127.0.0.1" && url.port === "3311"
      && url.pathname === "/echelon_audit_full" && url.username === "root" && !url.password
      && process.env.AUDIT_INTEGRATION_TEST_DB === "1";
    const syntheticCi = process.env.CI === "1" && url.port === "3306"
      && url.pathname === "/echelon_ci" && url.username === "root" && url.password === "root";
    if (url.protocol !== "mysql:" || !["127.0.0.1", "localhost"].includes(url.hostname)
      || url.search || url.hash || process.env.DATABASE_CUTOVER_USE_EXTERNAL_TARGET === "true"
      || process.env.EXTERNAL_DATABASE_URL
      || (!assignedAudit && !syntheticCi && url.pathname !== "/echelon_blog_test"))
      throw new Error("Blog lifecycle tests require a designated local disposable database");
    pool = mysql.createPool({ uri: url.toString(), connectionLimit: 4, timezone: "Z" });
    state.db = drizzle(pool);
    await state.db.execute(sql`SELECT id FROM blog_automation_runs LIMIT 1`);
  });
  beforeEach(async () => {
    state.frozen = false;
    await pool.query("DROP TRIGGER IF EXISTS fixture_blog_recovery_reset");
    await state.db.execute(sql`DELETE FROM blog_automation_run_archives WHERE sourceRunId = 'weekly-echelon-blog'`);
    await state.db.execute(sql`DELETE FROM blog_automation_runs WHERE id = 'weekly-echelon-blog'`);
    await state.db.execute(sql`DELETE FROM blog_posts WHERE slug LIKE 'fixture-%'`);
  });
  afterAll(async () => {
    if (!pool) return;
    await pool.query("DROP TRIGGER IF EXISTS fixture_blog_recovery_reset");
    await state.db.execute(sql`DELETE FROM blog_automation_run_archives WHERE sourceRunId = 'weekly-echelon-blog'`);
    await state.db.execute(sql`DELETE FROM blog_automation_runs WHERE id = 'weekly-echelon-blog'`);
    await state.db.execute(sql`DELETE FROM blog_posts WHERE slug LIKE 'fixture-%'`);
    await pool.end();
  });
  it("deduplicates weekly enqueue and only lets one replica own a step", async () => {
    const queued = await Promise.all([enqueueWeeklyBlog(NOW), enqueueWeeklyBlog(NOW)]);
    expect(queued.map(x => x.action).sort()).toEqual(["already_queued", "queued"]);
    const claims = await Promise.all([claimBlogStep(), claimBlogStep()]);
    expect(claims.filter(Boolean)).toHaveLength(1);
    const first = claims.find(Boolean)!;
    await first.save({ phase: "research", topic, revision: 0 });
    const restart = (await claimBlogStep())!;
    expect(restart.run.progress.phase).toBe("research");
    await restart.complete("fixture_complete");
    expect((await enqueueWeeklyBlog(NOW)).action).toBe("already_completed");
    expect(await claimBlogStep()).toBeNull();
  });
  it("fences a stale replica after its lease expires", async () => {
    await enqueueWeeklyBlog(NOW); const first = (await claimBlogStep())!;
    await state.db.execute(sql`UPDATE blog_automation_runs SET leaseUntil = DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 1 MINUTE) WHERE id = 'weekly-echelon-blog'`);
    const second = (await claimBlogStep())!;
    await expect(first.save({ phase: "research", topic, revision: 0 })).rejects.toThrow("lost ownership");
    await second.complete("fixture_complete");
  });
  it("keeps paid submission intent after a process dies before recording its response", async () => {
    await enqueueWeeklyBlog(NOW); const first = (await claimBlogStep())!;
    await first.checkpoint({ phase: "draft-submit", topic, revision: 0, submissionPending: true });
    await state.db.execute(sql`UPDATE blog_automation_runs SET leaseUntil = DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 1 MINUTE) WHERE id = 'weekly-echelon-blog'`);
    const restarted = (await claimBlogStep())!;
    expect(restarted.run.progress.submissionPending).toBe(true);
    await restarted.fail("fixture_uncertain");
    expect((await enqueueWeeklyBlog(NOW)).action).toBe("failed_requires_inspection");
  });
  it.each([false, true])("preserves a failed submission across week rollover (not-sent diagnostic %s)", async notSent => {
    await enqueueWeeklyBlog(NOW);
    const step = (await claimBlogStep())!;
    await step.checkpoint({ phase: "draft-submit", topic, revision: 0, submissionPending: true,
      ...(notSent ? { submissionNotSent: true as const } : {}) });
    await step.fail("fixture_requires_operator_inspection");
    const [before] = await state.db.execute(sql`SELECT * FROM blog_automation_runs WHERE id = 'weekly-echelon-blog'`);
    const nextWeek = new Date(NOW.getTime() + 7 * 24 * 60 * 60_000);
    const results = [await enqueueWeeklyBlog(nextWeek), await enqueueWeeklyBlog(nextWeek)];
    expect(results.map(result => result.action)).toEqual(["failed_requires_inspection", "failed_requires_inspection"]);
    const [after] = await state.db.execute(sql`SELECT * FROM blog_automation_runs WHERE id = 'weekly-echelon-blog'`);
    expect(after).toEqual(before);
    expect(await claimBlogStep()).toBeNull();
  });
  it("archives only safe metadata from the exact definitely-unsent failure before queuing a fresh run", async () => {
    await seedDefinitelyUnsentRun();
    expect(await enqueueWeeklyBlog(NOW)).toEqual({ ok: true, action: "queued_after_definitely_unsent_archive" });
    const [archives] = await state.db.execute(sql`SELECT sourceRunId, sourceRunKey, sourceStatus, phase, attempts, failureService, failureKind, archiveReason FROM blog_automation_run_archives`);
    expect(archives).toEqual([{
      sourceRunId: "weekly-echelon-blog", sourceRunKey: "weekly:2037-10-05", sourceStatus: "failed",
      phase: "draft-submit", attempts: 4, failureService: "openai", failureKind: "missing_credential",
      archiveReason: "definitely_unsent_missing_credential",
    }]);
    const [run] = await state.db.execute(sql`SELECT runKey, status, progress, attempts, lastError, claimToken, leaseUntil FROM blog_automation_runs WHERE id = 'weekly-echelon-blog'`);
    expect(run[0]).toMatchObject({ runKey: "weekly:2037-10-05", status: "pending", attempts: 0, lastError: null, claimToken: null, leaseUntil: null });
    expect(JSON.parse(run[0].progress)).toEqual({ phase: "topic", revision: 0 });
    const [posts] = await state.db.execute(sql`SELECT COUNT(*) AS total FROM blog_posts WHERE slug = ${topic.slug}`);
    expect(Number(posts[0].total)).toBe(0);
  });
  it("allows exactly one concurrent archive-and-requeue operation", async () => {
    await seedDefinitelyUnsentRun();
    const outcomes = await Promise.all([enqueueWeeklyBlog(NOW), enqueueWeeklyBlog(NOW)]);
    expect(outcomes.map(outcome => outcome.action).sort()).toEqual(["already_queued", "queued_after_definitely_unsent_archive"]);
    const [archives] = await state.db.execute(sql`SELECT COUNT(*) AS total FROM blog_automation_run_archives`);
    expect(Number(archives[0].total)).toBe(1);
  });
  it("rolls back the archive if resetting the live run fails", async () => {
    await seedDefinitelyUnsentRun();
    await pool.query(`CREATE TRIGGER fixture_blog_recovery_reset BEFORE UPDATE ON blog_automation_runs FOR EACH ROW
      BEGIN IF NEW.status = 'pending' THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'fixture recovery reset failure'; END IF; END`);
    try {
      await expect(enqueueWeeklyBlog(NOW)).rejects.toThrow();
      const [archives] = await state.db.execute(sql`SELECT COUNT(*) AS total FROM blog_automation_run_archives`);
      expect(Number(archives[0].total)).toBe(0);
      const [runs] = await state.db.execute(sql`SELECT status, progress, attempts, lastError FROM blog_automation_runs WHERE id = 'weekly-echelon-blog'`);
      expect(runs[0]).toMatchObject({ status: "failed", attempts: 4, lastError: definitelyUnsentError });
      expect(runs[0].progress).toBe(JSON.stringify(definitelyUnsent));
    } finally { await pool.query("DROP TRIGGER fixture_blog_recovery_reset"); }
  });
  it("still queues a new week after a completed run", async () => {
    await enqueueWeeklyBlog(NOW);
    await (await claimBlogStep())!.complete("fixture_complete");
    const nextWeek = new Date(NOW.getTime() + 7 * 24 * 60 * 60_000);
    expect((await enqueueWeeklyBlog(nextWeek)).action).toBe("queued");
    expect((await claimBlogStep())!.run.progress).toEqual({ phase: "topic", revision: 0 });
  });
  it("retains returned model identifiers through retry and a new worker claim", async () => {
    await enqueueWeeklyBlog(NOW);
    const first = (await claimBlogStep())!;
    await first.checkpoint({ phase: "draft-submit", topic, revision: 0, submissionPending: true });
    await first.retry({ phase: "draft-poll", topic, revision: 0, responseId: "resp_fixture_returned" });
    const restarted = (await claimBlogStep())!;
    expect(restarted.run.progress).toMatchObject({ phase: "draft-poll", responseId: "resp_fixture_returned" });
    expect(restarted.run.progress.submissionPending).toBeUndefined();
    await restarted.complete("fixture_response_preserved");
  });
  it("publishes and completes in one transaction, rejecting completed replays", async () => {
    await enqueueWeeklyBlog(NOW); const step = (await claimBlogStep())!;
    await step.save(approved); const publisher = (await claimBlogStep())!;
    expect(await publisher.publish(post)).toBe("published");
    await expect(publisher.publish(post)).rejects.toThrow("lost ownership");
    const [rows] = await state.db.execute(sql`SELECT status FROM blog_automation_runs WHERE id = 'weekly-echelon-blog'`);
    expect(rows[0].status).toBe("completed");
    const [posts] = await state.db.execute(sql`SELECT COUNT(*) AS total FROM blog_posts WHERE slug = ${topic.slug}`);
    expect(Number(posts[0].total)).toBe(1);
  });
  it("does not write unapproved content or publish under a maintenance freeze", async () => {
    await enqueueWeeklyBlog(NOW); const step = (await claimBlogStep())!;
    await expect(step.publish(post)).rejects.toThrow("not approved");
    state.frozen = true;
    await expect(step.publish(post)).rejects.toThrow("maintenance");
    state.frozen = false; await step.fail("fixture_not_approved");
  });
  it("deduplicates existing slugs and recent publications inside the transaction", async () => {
    // MySQL TIMESTAMP rounds fractional seconds, which can make a fresh fixture appear future-dated.
    const recentPost = { ...post, publishedAt: new Date(Math.floor(Date.now() / 1000) * 1000) };
    await state.db.insert(blogPosts).values(recentPost);
    await enqueueWeeklyBlog(NOW); let step = (await claimBlogStep())!; await step.save(approved); step = (await claimBlogStep())!;
    expect(await step.publish(post)).toBe("already_published");
    await state.db.execute(sql`DELETE FROM blog_automation_runs WHERE id = 'weekly-echelon-blog'`);
    await enqueueWeeklyBlog(NOW); step = (await claimBlogStep())!;
    const next = { ...post, slug: "fixture-second-blog" };
    await step.save({ ...approved, topic: { ...topic, slug: next.slug } }); step = (await claimBlogStep())!;
    expect(await step.publish(next)).toBe("recent_article");
  });
  it("rolls back the article insert if completing the run fails", async () => {
    await enqueueWeeklyBlog(NOW); let step = (await claimBlogStep())!; await step.save(approved); step = (await claimBlogStep())!;
    await state.db.execute(sql`CREATE TRIGGER fixture_blog_completion BEFORE UPDATE ON blog_automation_runs FOR EACH ROW BEGIN IF NEW.status = 'completed' THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'fixture commit failure'; END IF; END`);
    try {
      await expect(step.publish(post)).rejects.toThrow();
      const [rows] = await state.db.execute(sql`SELECT COUNT(*) AS total FROM blog_posts WHERE slug = ${topic.slug}`);
      expect(Number(rows[0].total)).toBe(0);
    } finally { await state.db.execute(sql`DROP TRIGGER fixture_blog_completion`); }
  });
  async function seedSkippedWeek(overrides: Record<string, unknown> = {}) {
    const row = { runKey: "weekly:2037-10-05", status: "completed", progress: JSON.stringify({phase:"topic",revision:0}), attempts: 1,
      lastError: "skipped_recent_article", claimToken: null, leaseUntil: null, ...overrides };
    await state.db.execute(sql`INSERT INTO blog_automation_runs (id,runKey,status,progress,attempts,lastError,claimToken,leaseUntil,startedAt)
      VALUES ('weekly-echelon-blog',${row.runKey},${row.status},${row.progress},${row.attempts},${row.lastError},${row.claimToken},${row.leaseUntil},'2037-10-05 14:01:00')`);
  }
  it("recovers an unattempted current-week topic skipped by the old rolling window exactly once", async () => {
    await seedSkippedWeek();
    const now = new Date("2037-10-06T15:00:00Z");
    const claims = await Promise.all([claimBlogStep(now), claimBlogStep(now)]);
    expect(claims.filter(Boolean)).toHaveLength(1);
    const claim = claims.find(Boolean)!;
    expect(claim.run.runKey).toBe("weekly:2037-10-05");
    expect(claim.run.progress).toEqual({phase:"topic",revision:0});
    expect(claim.run.startedAt.getTime()).toBeGreaterThanOrEqual(now.getTime());
    const [posts] = await state.db.execute(sql`SELECT COUNT(*) AS total FROM blog_posts`);
    expect(Number(posts[0].total)).toBe(0);
  });
  it.each([
    ["other week", {runKey:"weekly:2037-09-28"}],
    ["failed submission", {status:"failed"}],
    ["publication completed", {progress:JSON.stringify({phase:"publish",revision:0})}],
    ["uncertain submission", {progress:JSON.stringify({phase:"topic",revision:0,submissionPending:true})}],
    ["saved response", {progress:JSON.stringify({phase:"topic",revision:0,responseId:"resp_fixture"})}],
    ["unexpected field", {progress:JSON.stringify({phase:"topic",revision:0,topic:{slug:"fixture"}})}],
    ["active claim", {claimToken:"fixture-claim"}],
    ["active lease", {leaseUntil:new Date("2037-10-06T15:01:00Z")}],
    ["other completion reason", {lastError:null}],
    ["multiple attempts", {attempts:2}],
  ])("does not recover %s", async (_label, overrides) => {
    await seedSkippedWeek(overrides);
    const [before] = await state.db.execute(sql`SELECT * FROM blog_automation_runs`);
    expect(await claimBlogStep(new Date("2037-10-06T15:00:00Z"))).toBeNull();
    const [after] = await state.db.execute(sql`SELECT * FROM blog_automation_runs`);
    expect(after).toEqual(before);
  });
  it("does not requeue if this weekly period already has an automated publication", async () => {
    await seedSkippedWeek();
    await state.db.insert((await import("../drizzle/schema")).blogPosts).values({...post,slug:"fixture-this-week",publishedAt:new Date("2037-10-05T14:00:00Z")});
    expect(await claimBlogStep(new Date("2037-10-06T15:00:00Z"))).toBeNull();
  });

  it.each([
    ["prior period", {publishedAt:new Date("2000-01-01T00:00:00Z")}],
    ["draft", {published:0,publishedAt:new Date()}],
    ["future publication", {publishedAt:new Date(Date.now() + 24 * 60 * 60_000)}],
    ["wrong exact tag", {tags:"Not Automated Article"}],
  ])("does not suppress an approved publication because of %s", async (_label, metadata) => {
    await state.db.insert(blogPosts).values({...post,...metadata,slug:"fixture-nonblocking"});
    await enqueueWeeklyBlog(new Date());
    let step = (await claimBlogStep())!; await step.save(approved); step = (await claimBlogStep())!;
    expect(await step.publish(post)).toBe("published");
  });
  it("rolls back a skipped-week recovery when the claim update fails", async () => {
    await seedSkippedWeek();
    const [before] = await state.db.execute(sql`SELECT * FROM blog_automation_runs`);
    await pool.query(`CREATE TRIGGER fixture_blog_recovery_reset BEFORE UPDATE ON blog_automation_runs FOR EACH ROW
      BEGIN IF NEW.status = 'processing' THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'fixture claim failure'; END IF; END`);
    try {
      await expect(claimBlogStep(new Date("2037-10-06T15:00:00Z"))).rejects.toThrow();
      const [after] = await state.db.execute(sql`SELECT * FROM blog_automation_runs`);
      expect(after).toEqual(before);
    } finally { await pool.query("DROP TRIGGER fixture_blog_recovery_reset"); }
  });

});

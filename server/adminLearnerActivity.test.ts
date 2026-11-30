import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { assessmentActivitySessions, diagnosticSessions, examResults, learningActivitySessions, productAnalyticsEvents, questionAttempts, users } from "../drizzle/schema";
const state = vi.hoisted(() => ({ getDb: vi.fn() }));
vi.mock("./db", () => state);
vi.mock("./_core/env", () => ({ ENV: { cookieSecret: "learner-discovery-test-only-secret" } }));
import { adminRouter } from "./routers/admin";
import { assessmentActivityEmailHash } from "./assessmentActivity";
import { hashAnalyticsEmail } from "./analytics";
import { gamePlayerHashForSelection } from "./gameAnalytics";
import { finalizeLearnerFeed, readLearnerCohortComparison, signInMethod } from "./adminLearnerActivity";
function caller(role: "admin" | "user" | null) {
  return adminRouter.createCaller({ user: role ? { id: 1, role } as never : null, studentEmail: "verified@example.test", req: { headers: {} } as never, res: {} as never });
}
const dialect = new MySqlDialect();
function expectHashPredicate(compiled: { sql: string; params: unknown[] }, column: "anonymousHash" | "emailHash", hash: string) {
  const predicate = `\`product_analytics_events\`.\`${column}\` = ?`;
  const offset = compiled.sql.indexOf(predicate);
  expect(offset, `Missing ${column} equality predicate`).toBeGreaterThanOrEqual(0);
  const parameter = (compiled.sql.slice(0, offset).match(/\?/g) ?? []).length;
  expect(compiled.params[parameter], `${column} must bind the selected learner hash`).toBe(hash);
}
function mockDatabase(data: Map<unknown, unknown[]> = new Map()) {
  const queries: { table: unknown; fields: unknown; conditions?: unknown; orders?: unknown[]; groups?: unknown[]; limit?: number }[] = [];
  const select = (fields: unknown) => {
    const call = { table: null, fields } as typeof queries[number];
    queries.push(call);
    const q = {
      from: (table: unknown) => { call.table = table; return q; },
      where: (conditions: unknown) => { call.conditions = conditions; return q; },
      orderBy: (...orders: unknown[]) => { call.orders = orders; return q; },
      groupBy: (...groups: unknown[]) => { call.groups = groups; return q; },
      limit: (limit: number) => {
        call.limit = limit;
        const rows = data.get(call.table) ?? [];
        // The activity feed reads sign-in/tutor and game events separately.
        // Do not return non-game rows merely because both reads share a table.
        const filter = call.table === productAnalyticsEvents && call.conditions
          ? dialect.sqlToQuery(call.conditions as never) : null;
        return Promise.resolve(filter?.sql.includes("`eventName` in")
          ? rows.filter(row => filter.params.includes((row as { event: string }).event)) : rows);
      },
    };
    return q;
  };
  state.getDb.mockResolvedValue({ select, selectDistinct: select });
  return queries;
}
beforeEach(() => { vi.clearAllMocks(); });
describe("admin learner activity", () => {
  it("keeps Learners under Learning with a compact overview link, and never instruments routine authentication", () => {
    const admin = readFileSync(new URL("../client/src/pages/Admin.tsx", import.meta.url), "utf8");
    expect(admin).toMatch(/label: "Learning",[\s\S]*?id: "learners", label: "Learners"/);
    expect(admin).toContain('activeTab === "learners" && <AdminLearnerActivity />');
    expect(admin).toContain('View learner activity →');
    const sdk = readFileSync(new URL("./_core/sdk.ts", import.meta.url), "utf8");
    expect(sdk).not.toContain("recordLearnerSignIn");
    const context = readFileSync(new URL("./_core/context.ts", import.meta.url), "utf8");
    expect(context).not.toContain("recordLearnerSignIn");
  });
  it.each([null, "user"] as const)("rejects %s, including email-cookie-only identity, before querying", async role => {
    await expect(caller(role).learnerSearch({ query: "alice" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller(role).learnerSearch({ query: "alice@example.test" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller(role).learnerActivity({ learner: { email: "alice@example.test" }, days: 7 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(state.getDb).not.toHaveBeenCalled();
  });
  it("validates fixed time windows, bounded inputs and strict identity shape", async () => {
    for (const days of [0, 8, 365]) await expect(caller("admin").learnerActivity({ learner: { userId: 1 }, days } as never)).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller("admin").learnerActivity({ learner: { userId: 1, email: "alice@example.test" }, days: 7 } as never)).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller("admin").learnerSearch({ query: "aa" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller("admin").learnerSearch({ query: "a".repeat(321) })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(state.getDb).not.toHaveBeenCalled();
  });
  it("returns database unavailable as an error, not empty history", async () => {
    state.getDb.mockResolvedValue(null);
    await expect(caller("admin").learnerActivity({ learner: { userId: 1 }, days: 7 })).rejects.toThrow("Database unavailable");
  });
  it("keeps email-only records separate from matching account names and uses bounded SQL search", async () => {
    const queries = mockDatabase(new Map<unknown, unknown[]>([[users, [{ id: 4, name: "Actual account", email: "alice@example.test" }]], [examResults, [{ email: "alice@example.test" }]]]));
    const result = await caller("admin").learnerSearch({ query: "ALICE@example.test" });
    expect(result.learners).toEqual([
      { key: "user:4", name: "Actual account", email: "alice@example.test", selection: { userId: 4 } },
      { key: "email:alice@example.test", name: null, email: "alice@example.test", selection: { email: "alice@example.test" } },
    ]);
    for (const query of queries) expect(query.limit).toBe(21);
    expect(dialect.sqlToQuery(queries[0].conditions as never).params).toEqual(["alice@example.test"]);
    const emailQuery = dialect.sqlToQuery(queries[1].conditions as never);
    expect(emailQuery.sql).toContain('`userId` is null');
    expect(emailQuery.sql).toContain('`startedAt` >= ?');
  });
  it("discovers assessment-ledger-only verified emails with the issuance HMAC and the reader's bounded observed window", async () => {
    const queries = mockDatabase(new Map([[assessmentActivitySessions, [{ id: "session-fixture" }]]]));
    const result = await caller("admin").learnerSearch({ query: " ALICE@example.test " });
    expect(result.learners).toEqual([{ key: "email:alice@example.test", name: null, email: "alice@example.test", selection: { email: "alice@example.test" } }]);
    const ledger = queries.find(query => query.table === assessmentActivitySessions)!;
    expect(ledger.limit).toBe(1);
    const query = dialect.sqlToQuery(ledger.conditions as never);
    expect(query.params).toContain(assessmentActivityEmailHash("alice@example.test"));
    expect(query.params).not.toContain(hashAnalyticsEmail("alice@example.test"));
    expect(query.params).toEqual(expect.arrayContaining(["verified-email", "observed"]));
    expect(query.sql).toContain('`userId` is null');
    expect(query.sql).toContain('`startedAt` >= ?');
    expect(query.sql).toContain('`lastObservedAt` <= ?');
    expect(query.sql).not.toContain("like");
    const numeric = query.params.filter((value): value is number => typeof value === "number");
    expect(numeric[2] - numeric[0]).toBe(30 * 86400000);
    expect(query.params).not.toContain("alice@example.test");
  });
  it("keeps an assessment-only email option separate from a matching named account", async () => {
    mockDatabase(new Map<unknown, unknown[]>([[users, [{ id: 4, name: "Account name", email: "alice@example.test" }]], [assessmentActivitySessions, [{ id: "session-fixture" }]]]));
    const result = await caller("admin").learnerSearch({ query: "alice@example.test" });
    expect(result.learners.map(row => [row.key, row.name, row.selection])).toEqual([
      ["user:4", "Account name", { userId: 4 }], ["email:alice@example.test", null, { email: "alice@example.test" }],
    ]);
  });
  it.each(["alice", "alice@", "alice@example"])("does not inspect irreversible assessment hashes for prefix or incomplete email %s", async query => {
    const queries = mockDatabase(new Map([[assessmentActivitySessions, [{ id: "session-fixture" }]]]));
    expect((await caller("admin").learnerSearch({ query })).learners).toEqual([]);
    expect(queries.some(value => value.table === assessmentActivitySessions)).toBe(false);
  });
  it("does not invent a verified-email learner when every bounded source is empty", async () => {
    const queries = mockDatabase();
    expect((await caller("admin").learnerSearch({ query: "absent@example.test" })).learners).toEqual([]);
    expect(queries.find(query => query.table === assessmentActivitySessions)?.limit).toBe(1);
  });
  it("escapes prefix wildcard input and reports truncated search", async () => {
    const queries = mockDatabase(new Map<unknown, unknown[]>([[users, Array.from({ length: 21 }, (_, id) => ({ id, name: "Account", email: null }))]]));
    const result = await caller("admin").learnerSearch({ query: "a_%" });
    expect(result.learners).toHaveLength(20);
    expect(result.partial).toBe(true);
    expect(dialect.sqlToQuery(queries[0].conditions as never).params).toEqual(["a\\_\\%%", "a\\_\\%%"]);
  });
  it("uses canonical mock/math scores, recorder active seconds and diagnostic completions without exposing raw identities/content", async () => {
    const at = new Date();
    const queries = mockDatabase(new Map<unknown, unknown[]>([
      [productAnalyticsEvents, [{ id: 1, at, event: "login", metadata: '{"method":"email_otp","activityVersion":1,"token":"secret"}', course: null }, { id: 2, at, event: "ai_tutor_session_saved", metadata: '{"conversation":"secret"}', course: "oit" }]],
      [learningActivitySessions, [{ id: 3, at, startedAt: new Date(at.getTime() - 100_000), course: "oit", type: "quiz", seconds: 50, status: "completed", sessionKey: "secret" }]],
      [examResults, [{ id: 4, at, course: "oit", correct: 8, total: 10, calc: "no" }, { id: 5, at, course: "oit", correct: 4, total: 5, calc: "yes" }]],
      [diagnosticSessions, [{ id: 6, at, course: "oit", correct: 2, total: 3 }]],
      [questionAttempts, [{ group: "secret-run", at, course: "oit", mode: "standard", correct: "3", total: "4" }]],
    ]));
    const result = await caller("admin").learnerActivity({ learner: { email: "alice@example.test" }, days: 30 });
    expect(result.items).toHaveLength(7);
    expect(result.recordedStudySeconds).toBe(50);
    expect(result.items.find(item => item.kind === "mock")).toMatchObject({ label: "Mock exam", correct: 8, total: 10 });
    expect(result.items.find(item => item.kind === "math")).toMatchObject({ label: "Math practice", correct: 4, total: 5 });
    expect(result.items.find(item => item.kind === "practice")).toMatchObject({ correct: 3, total: 4 });
    expect(JSON.stringify(result)).not.toMatch(/secret|sessionKey|anonymousHash|alice@/);
    for (const query of queries) {
      expect(query.limit).toBe(201);
      const compiled = dialect.sqlToQuery(query.conditions as never);
      if (query.table !== productAnalyticsEvents) expect(compiled.sql).toContain('`userId` is null');
    }
    const eventQueries = queries.filter(query => query.table === productAnalyticsEvents).map(query => dialect.sqlToQuery(query.conditions as never));
    expect(eventQueries).toHaveLength(2);
    // Classify by event parameters, never by the identity predicate under test.
    const gameQueries = eventQueries.filter(query => query.params.includes("game_answered") && query.params.includes("game_round_completed"));
    expect(gameQueries).toHaveLength(1);
    const game = gameQueries[0];
    expectHashPredicate(game, "anonymousHash", gamePlayerHashForSelection({ email: "alice@example.test" }));
    expect(game.params).toEqual(expect.arrayContaining([gamePlayerHashForSelection({ email: "alice@example.test" }), "game_answered", "game_round_completed"]));
    expect(game.sql).not.toContain("emailHash");
    const analyticsQueries = eventQueries.filter(query => query.params.includes("login") && query.params.includes("ai_tutor_session_saved"));
    expect(analyticsQueries).toHaveLength(1);
    const analytics = analyticsQueries[0];
    expectHashPredicate(analytics, "emailHash", hashAnalyticsEmail("alice@example.test"));
    expect(analytics.sql).toContain('`userId` is null');
    expect(analytics.sql).not.toContain("anonymousHash");
    expect(analytics.params).toEqual(expect.arrayContaining([hashAnalyticsEmail("alice@example.test"), "login", "ai_tutor_session_saved"]));
    const practiceQuery = queries.find(query => query.table === questionAttempts)!;
    expect(dialect.sqlToQuery(practiceQuery.conditions as never)).toMatchObject({ params: expect.arrayContaining(["alice@example.test"]) });
    expect(dialect.sqlToQuery(practiceQuery.conditions as never).sql).toContain("<> 'mock'");
    expect(practiceQuery.groups).toHaveLength(3);
    expect(dialect.sqlToQuery(practiceQuery.groups![0] as never).sql).toContain("concat('legacy:'");
  });
  it("rejects a null-user-only game identity and a hash bound to the wrong predicate", async () => {
    const queries = mockDatabase();
    await caller("admin").learnerActivity({ learner: { email: "alice@example.test" }, days: 30 });
    const gameQueries = queries.filter(query => query.table === productAnalyticsEvents)
      .map(query => dialect.sqlToQuery(query.conditions as never))
      .filter(query => query.params.includes("game_answered") && query.params.includes("game_round_completed"));
    expect(gameQueries).toHaveLength(1);
    const game = gameQueries[0];
    const hash = gamePlayerHashForSelection({ email: "alice@example.test" });
    expectHashPredicate(game, "anonymousHash", hash);
    // In-memory mutations only: never modify the production reader or query the DB.
    const missingHash = { ...game, sql: game.sql.replace('`anonymousHash` = ?', '`userId` is null') };
    expect(missingHash.sql).toContain('`userId` is null');
    expect(missingHash.params).toContain(hash);
    expect(() => expectHashPredicate(missingHash, "anonymousHash", hash)).toThrow("Missing anonymousHash equality predicate");
    const wrongHash = { ...game, params: game.params.map(value => value === hash ? hashAnalyticsEmail("alice@example.test") : value) };
    expect(() => expectHashPredicate(wrongHash, "anonymousHash", hash)).toThrow("anonymousHash must bind the selected learner hash");
  });
  it("links identified game events to the selected email without exposing the player hash", async () => {
    const at = new Date();
    mockDatabase(new Map<unknown, unknown[]>([[productAnalyticsEvents, [
      { id: 10, at, event: "game_answered", metadata: '{"mode":"rapid-swipe","playerKind":"identified"}', course: "oit", anonymousHash: gamePlayerHashForSelection({ email: "alice@example.test" }) },
      { id: 11, at, event: "game_round_completed", metadata: '{"mode":"rapid-swipe","playerKind":"identified"}', course: "oit", anonymousHash: gamePlayerHashForSelection({ email: "alice@example.test" }) },
    ]]]));
    const result = await caller("admin").learnerActivity({ learner: { email: "alice@example.test" }, days: 30 });
    expect(result.metrics).toMatchObject({ gameAnswers: 1, gameRoundsCompleted: 1, courses: ["oit"] });
    expect(result.items.filter(item => item.kind === "game")).toHaveLength(2);
    expect(JSON.stringify(result)).not.toContain(gamePlayerHashForSelection({ email: "alice@example.test" }));
  });
  it("account queries use recorded user IDs only and never reverse game HMACs", async () => {
    const queries = mockDatabase();
    await caller("admin").learnerActivity({ learner: { userId: 42 }, days: 7 });
    for (const query of queries) {
      const compiled = dialect.sqlToQuery(query.conditions as never);
      if (query.table === productAnalyticsEvents && !compiled.sql.includes("anonymousHash")) expect(compiled.params).toContain("42");
      if (query.table !== productAnalyticsEvents) expect(compiled.params).toContain(42);
      expect(compiled.sql).not.toContain("studentEmail");
    }
  });
  it("compares a selected learner with other identified records without assigning game activity to the cohort", async () => {
    mockDatabase(new Map<unknown, unknown[]>([
      [questionAttempts, [
        { userId: 1, studentEmail: "selected@example.test", sessionId: "selected-run" },
        { userId: 2, studentEmail: "other@example.test", sessionId: "other-run-1" },
        { userId: 2, studentEmail: "other@example.test", sessionId: "other-run-1" },
      ]],
      [examResults, [{ userId: 2, studentEmail: "other@example.test", calcOnly: "no" }]],
      [learningActivitySessions, [{ userId: 3, studentEmail: "third@example.test" }]],
      [productAnalyticsEvents, [{ userId: 2 }]],
    ]));
    await expect(readLearnerCohortComparison({ userId: 1 }, 30)).resolves.toMatchObject({
      cohortSize: 2,
      excludedSelectedLearner: true,
      average: { practiceRuns: 0.5, mockExams: 0.5, tutorSessions: 0.5, gameAnswers: null, gameRoundsCompleted: null },
    });
  });
  it("sorts deterministically, flags truncation and invents neither session spans nor logout", () => {
    const since = new Date("2026-11-01"), until = new Date("2026-11-08");
    const item = { key: "a", at: new Date("2026-11-07"), kind: "signin" as const, label: "Signed in", course: null, detail: "OAuth" };
    expect(finalizeLearnerFeed([item], false, since, until)).toMatchObject({ recordedStudySeconds: 0, lastObservedAt: item.at, partial: false, items: [item] });
    const many = Array.from({ length: 201 }, (_, index) => ({ ...item, key: String(index).padStart(3, "0") }));
    const feed = finalizeLearnerFeed(many.reverse(), false, since, until);
    expect(feed.items).toHaveLength(200); expect(feed.items[0].key).toBe("000"); expect(feed.partial).toBe(true);
    expect(feed).not.toHaveProperty("duration"); expect(feed).not.toHaveProperty("logout");
  });
  it.each([null, "", "{", "null", '[]', '{"method":"__proto__","activityVersion":1}', '{"method":"oauth"}'])("rejects unrecognized sign-in metadata %s", metadata => expect(signInMethod(metadata)).toBeNull());
});

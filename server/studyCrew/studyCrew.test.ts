import { createRequire } from "node:module";
import { drizzle } from "drizzle-orm/mysql-proxy";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getCrewChallenge } from "../../shared/crewChallenge";
import type { TrpcContext } from "../_core/context";
import { getDb } from "../db";
import { studyCrewRouter } from "../routers/studyCrewRouter";
import { studyWeek, validCompletion, WEEK_MS } from "./weekly";

vi.mock("../db", () => ({ getDb: vi.fn() }));
const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as typeof import("node:sqlite");
const start = Date.UTC(2030, 0, 7, 12);
let sql: InstanceType<typeof DatabaseSync>;
let memberInsertFailure: string | undefined;

// Execute the actual Drizzle predicates in RAM. Only this single-threaded
// harness drops MySQL row locks. Check locking separately on disposable MySQL.
beforeEach(() => {
  memberInsertFailure = undefined;
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(start);
  vi.stubEnv("JWT_SECRET", "test-only-not-for-production");
  sql = new DatabaseSync(":memory:");
  sql.exec(`
    CREATE TABLE study_crews (
      id INTEGER PRIMARY KEY AUTOINCREMENT, ownerKey TEXT, inviteHash TEXT UNIQUE,
      inviteExpiresAt INTEGER, lastEarnedWeek INTEGER, streak INTEGER DEFAULT 0
    );
    CREATE TABLE study_crew_members (memberKey TEXT PRIMARY KEY, crewId INTEGER, completedWeek INTEGER, joinedAt INTEGER);
  `);
  const db = drizzle(async (query, params, method) => {
    if (memberInsertFailure && query.startsWith("insert into `study_crew_members`")) {
      throw Object.assign(new Error("Synthetic membership write failure"), { code: memberInsertFailure });
    }
    const statement = query.replace(/ for update$/i, "").replace(/default\)$/i, query.includes("study_crews") ? "0)" : "NULL)").replace(/default/gi, "NULL");
    if (method === "all") return { rows: sql.prepare(statement).all(...params).map(Object.values) };
    try {
      const result = sql.prepare(statement).run(...params);
      return { rows: [{ insertId: Number(result.lastInsertRowid), affectedRows: Number(result.changes) }] };
    } catch (error) {
      if (String(error).includes("UNIQUE constraint")) throw Object.assign(new Error("Duplicate"), { code: "ER_DUP_ENTRY" });
      throw error;
    }
  });
  Object.assign(db, { transaction: async (fn: (tx: typeof db) => Promise<unknown>) => {
    sql.exec("BEGIN");
    try {
      const result = await fn(db);
      sql.exec("COMMIT");
      return result;
    } catch (error) {
      sql.exec("ROLLBACK");
      throw error;
    }
  } });
  vi.mocked(getDb).mockResolvedValue(db as unknown as NonNullable<Awaited<ReturnType<typeof getDb>>>);
});

afterEach(() => {
  sql.close();
  vi.unstubAllEnvs();
  vi.useRealTimers();
  vi.clearAllMocks();
});

function as(name: string | null, extra: Partial<TrpcContext> = {}) {
  return studyCrewRouter.createCaller({
    res: { setHeader: vi.fn() }, user: null, studentEmail: name && name + "@example.test", ...extra,
  } as TrpcContext);
}

function challenge(now = Date.now()) {
  const items = getCrewChallenge(new Date(now), true);
  return { crewId: 1, questionIds: items.map(row => row.id), answers: items.map(row => (row.correctIndex + 1) % 4) };
}

async function setup() {
  const owner = as("owner");
  await owner.change({ action: "create" });
  const { crewId } = (await owner.status())!;
  const { token } = await owner.change({ action: "issue", crewId });
  const join = { action: "join" as const, token: token! };
  const member = as("member");
  await member.change(join);
  return { owner, member, join, crewId };
}

describe("Private study crews", () => {
  it("requires verified learner access, rejects identity overrides and prioritizes the OAuth session", async () => {
    await expect(as(null).status()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(as("test", { assessmentOnlySession: { candidateEmail: "test@example.test" } as never }).change({ action: "create" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(getDb).not.toHaveBeenCalled();
    const { owner } = await setup();
    await expect(owner.change({ action: "create", email: "other@example.test" } as never)).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(await as("owner", { user: { id: 7, email: "other@example.test" } as never }).status()).toBeNull();
    expect(await as("OWNER").status()).toMatchObject({ owner: true });
    vi.stubEnv("JWT_SECRET", "");
    await expect(owner.status()).rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE" });
  });

  it("shares no member IDs or answers, restricts invitation control and protects the stored invitation", async () => {
    const { owner, member, join, crewId } = await setup();
    expect(join.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const raw = JSON.stringify(["study_crews", "study_crew_members"].map(table => sql.prepare("SELECT * FROM " + table).all()));
    expect(raw).not.toContain(join.token);
    expect(raw).not.toContain("@example.test");
    expect(await member.status()).toEqual({
      crewId, owner: false, members: 2, done: false, earned: false, progress: 0, streak: 0,
      resetAt: Date.UTC(2030, 0, 14), inviteExpiresAt: null,
    });
    await expect(member.change({ action: "issue", crewId })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(as("outside").change({ action: "leave", crewId })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(member.change({ action: "revoke", crewId })).rejects.toMatchObject({ code: "FORBIDDEN" });
    const replacement = await owner.change({ action: "issue", crewId });
    await expect(as("other").change(join)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await owner.change({ action: "revoke", crewId });
    await expect(as("other").change({ ...join, token: replacement.token! })).rejects.toMatchObject({ code: "NOT_FOUND" });
    const fresh = await owner.change({ action: "issue", crewId });
    vi.setSystemTime(start + WEEK_MS);
    await expect(as("other").change({ ...join, token: fresh.token! })).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(await owner.status()).toMatchObject({ inviteExpiresAt: null });
  });

  it("keeps joins idempotent, bounds membership, rolls back duplicate creation and stops cross-crew joins", async () => {
    const { owner, member, join } = await setup();
    await member.change(join);
    await expect(member.change({ action: "create" })).rejects.toMatchObject({ code: "CONFLICT" });
    expect(sql.prepare("SELECT * FROM study_crews").all()).toHaveLength(1);
    const outsider = as("outsider");
    await outsider.change({ action: "create" });
    await expect(outsider.change(join)).rejects.toMatchObject({ code: "CONFLICT" });
    for (let i = 2; i < 12; i++) await as("member" + i).change(join);
    await expect(as("thirteenth").change(join)).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    expect(await owner.status()).toMatchObject({ members: 12 });
  });

  it.each([
    ["ER_DUP_ENTRY", "CONFLICT"],
    ["ER_LOCK_DEADLOCK", "CONFLICT"],
    ["ER_DBACCESS_DENIED_ERROR", "SERVICE_UNAVAILABLE"],
  ])("rolls back a failed membership write and safely maps %s", async (databaseCode, responseCode) => {
    memberInsertFailure = databaseCode;
    await expect(as("owner").change({ action: "create" })).rejects.toMatchObject({ code: responseCode });
    expect(sql.prepare("SELECT * FROM study_crews").all()).toHaveLength(0);
    expect(sql.prepare("SELECT * FROM study_crew_members").all()).toHaveLength(0);
  });

  it("counts participation once per member, preserves an earned week and resets after a missed week", async () => {
    const { owner, member, crewId } = await setup();
    expect(await as("outside").complete(challenge())).toEqual({ counted: false });
    expect(await owner.complete({ ...challenge(), crewId: crewId + 1 })).toEqual({ counted: false });
    const invalid = { ...challenge(), answers: Array(10).fill(4) };
    await expect(owner.complete(invalid)).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(owner.complete({ ...challenge(), score: 10 } as never)).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await owner.complete(challenge());
    await owner.complete(challenge());
    expect(await member.status()).toMatchObject({ done: false, progress: 1, streak: 0 });
    await member.complete(challenge());
    await owner.complete(challenge());
    expect(await owner.status()).toMatchObject({ done: true, progress: 2, streak: 1, earned: true });
    vi.setSystemTime(start + WEEK_MS);
    expect(await owner.status()).toMatchObject({ done: false, progress: 0, streak: 1, earned: false });
    await member.complete(challenge());
    await owner.complete(challenge());
    expect(await owner.status()).toMatchObject({ streak: 2 });
    vi.setSystemTime(start + 3 * WEEK_MS);
    expect(await owner.status()).toMatchObject({ streak: 0 });
    await owner.complete(challenge());
    await member.complete(challenge());
    await member.change({ action: "leave", crewId });
    expect(await owner.status()).toMatchObject({ streak: 1, progress: 2, members: 1 });
  });

  it("transfers ownership on departure, revokes old invites and removes the last crew record", async () => {
    const { owner, member, join, crewId } = await setup();
    await owner.change({ action: "leave", crewId });
    expect(await owner.status()).toBeNull();
    expect(await member.status()).toMatchObject({ owner: true, members: 1, inviteExpiresAt: null });
    await expect(owner.change(join)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await member.change({ action: "leave", crewId });
    expect(sql.prepare("SELECT * FROM study_crews").all()).toHaveLength(0);
  });

  it("accepts Sunday’s set briefly after the UTC reset and rejects missing, duplicate or stale items", () => {
    const boundary = studyWeek(start).resetAt;
    const { questionIds, answers } = challenge(boundary - 1);
    expect(validCompletion(questionIds, answers, boundary)).toBe(true);
    expect(validCompletion(questionIds, answers, boundary + 3_600_000)).toBe(false);
    expect(validCompletion(questionIds.slice(1), answers, boundary)).toBe(false);
    expect(validCompletion(Array(10).fill(questionIds[0]), answers, boundary)).toBe(false);
    expect(validCompletion(questionIds, answers.slice(1), boundary)).toBe(false);
  });
});

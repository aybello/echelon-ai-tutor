import { readFileSync } from "node:fs";
import type { SQL } from "drizzle-orm";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { examResults, questionAttempts, questions, type InsertExamResult, type InsertQuestionAttempt } from "../drizzle/schema";
import { paCourses, paForms, paTests, type PaTest } from "../shared/pennsylvaniaSession";
import { statePracticeBank } from "../shared/pennsylvaniaBanks";
import { ENV } from "./_core/env";
import type { TrpcContext } from "./_core/context";
import { issueSubscriptionToken } from "./_core/subscriptionToken";
import { getDb } from "./db";
import { paSupplements, paSupplementFloor } from "./pennsylvaniaSessionPool";
import { pennsylvaniaSessionRouter } from "./routers/pennsylvaniaSessionRouter";

const { owned } = vi.hoisted(() => ({ owned: new Set<string>() }));
// Keep the real session check, token verification and assessment-only guard.
vi.mock("./_core/access", async original => ({
  ...await original<typeof import("./_core/access")>(),
  resolveAccessByEmail: async (_email: string, key: string) => ({ hasAccess: owned.has(key) }),
  resolveAccess: async (_user: unknown, key: string) => ({ hasAccess: owned.has(key), isOwner: false }),
}));
vi.mock("./teams/attemptAttribution", async original => ({
  ...await original<typeof import("./teams/attemptAttribution")>(),
  resolveAttemptAttribution: async () => ({ orgId: null, organizationMemberId: null, flexLicenceId: null }),
}));
vi.mock("./db", async original => ({ ...await original<typeof import("./db")>(), getDb: vi.fn() }));

const dialect = new MySqlDialect();
type Source = { bankKey: string; questionNum: number; options: string[]; module: string; correctIndex: number };
const rows = paCourses.flatMap(key => {
  const n = statePracticeBank(key)!.count;
  const records: Source[] = JSON.parse(readFileSync(`content/us-banks/${key}/questions/bank-${n}.json`, "utf8"));
  return records.map(r => ({ ...r, options: JSON.stringify(r.options) }));
});
const results: InsertExamResult[] = [];
const attempts: InsertQuestionAttempt[] = [];
const hidden = new Set<string>();
const oldSecret = ENV.cookieSecret;
const credentials = { course: paCourses[0] };
const makeCaller = (studentEmail: string | null = "operator@example.test") =>
  pennsylvaniaSessionRouter.createCaller({ user: null, studentEmail } as TrpcContext);
const caller = makeCaller();
const cutoff: Record<PaTest, number> = { water: 20, filtration: 31, distribution: 30, wastewater: 54, collection: 50 };

beforeEach(() => {
  ENV.cookieSecret = "synthetic-only-pennsylvania-session-key";
  vi.useFakeTimers({ toFake: ["Date"] });
  owned.clear();
  for (const key of paCourses) owned.add(key);
  results.length = attempts.length = 0;
  hidden.clear();
  const tx = { insert: (table: unknown) => ({ values: (value: InsertExamResult | InsertQuestionAttempt[]) => {
    if (table === examResults && !Array.isArray(value)) results.push(value);
    else if (table === questionAttempts && Array.isArray(value)) attempts.push(...value);
    else throw new Error("Unexpected session write");
  } }) };
  vi.mocked(getDb).mockResolvedValue({
    select: () => ({ from: (table: unknown) => ({ where: (where: SQL) => {
      const { params, sql } = dialect.sqlToQuery(where);
      if (table === questions) {
        expect(sql).toContain("reviewStatus");
        return rows.filter(q => q.bankKey === params[0] && !hidden.has(q.module));
      }
      if (table === examResults) return results.filter(r => params.includes(r.sessionId));
      if (table === questionAttempts) return attempts.filter(r => params.includes(r.sessionId))
        .map(r => ({ id: r.sessionId, digest: r.operationPayloadHash }));
      throw new Error("Unexpected session read");
    } }) }),
    transaction: async (callback: (connection: typeof tx) => Promise<void>) => callback(tx),
  } as unknown as Awaited<ReturnType<typeof getDb>>);
});
afterEach(() => { vi.useRealTimers(); ENV.cookieSecret = oldSecret; });

async function start() {
  const { owner } = await caller.available(credentials);
  const active = await caller.start({ ...credentials, owner, tests: [...paTests] });
  const receipt = { ...credentials, owner, token: active.token };
  const keys = active.sections.map(({ test, questions }) => questions.map(({ id }) => id >= paSupplementFloor ?
    paSupplements[test].find(q => q.id === id)!.correctIndex :
    rows.find(q => q.questionNum === id && q.bankKey === paForms[test].course)!.correctIndex));
  return { active, receipt, keys };
}

it.each([0, -1])("scores every PA module separately at the handbook cutoff with offset %i", async delta => {
  const { active, receipt, keys } = await start();
  expect(active.deadline - Date.now()).toBe(240 * 60_000);
  expect(active.sections.map(section => section.questions.length)).toEqual([34, 53, 49, 82, 78]);
  const stems = active.sections.flatMap(({ questions }) => questions.map(q => q.question));
  expect(new Set(stems).size).toBe(296);
  for (const { questions } of active.sections) {
    for (const q of questions) {
      expect(q.options).toHaveLength(4);
      expect(q).not.toHaveProperty("correctIndex");
      expect(q).not.toHaveProperty("explanation");
    }
  }
  const decoded = JSON.parse(Buffer.from(active.token.split(".")[1], "base64url").toString());
  expect(JSON.stringify(decoded)).not.toMatch(/correctIndex|explanation|@example/);
  const answers = keys.map((key, i) => key.map((answer, j) => j < cutoff[paTests[i]] + delta ? answer : null));
  const scores = await caller.submit({ ...receipt, answers });
  expect(scores.map(s => s.score)).toEqual([20,31,30,54,50].map(n => n + delta));
  expect(scores.every(s => s.passed === (delta === 0))).toBe(true);
  expect(scores.map(s => s.review.map(q => q.correctIndex))).toEqual(keys);
  expect(results).toHaveLength(5);
  expect(results.every(r => r.examType.length <= 32 && r.timeTakenSeconds === null)).toBe(true);
  expect(attempts).toHaveLength(276);
  expect(attempts.every(a => a.questionId > 0 && a.questionId < paSupplementFloor)).toBe(true);
  vi.setSystemTime(active.deadline + 6 * 60_000);
  expect(await caller.submit({ ...receipt, answers })).toEqual(scores);
  await expect(caller.submit({ ...receipt, answers: keys })).rejects.toMatchObject({ code: "CONFLICT" });
  expect(results).toHaveLength(5);
});

it.each(paCourses)("limits %s to its own tests when no other pass is active", async course => {
  owned.clear(); owned.add(course);
  const { tests, owner } = await caller.available({ course });
  const expected = paTests.filter(test => paForms[test].course === course);
  expect(tests).toEqual(expected);
  for (const test of expected) {
    const { sections } = await caller.start({ course, owner, tests: [test] });
    expect(sections[0].questions).toHaveLength(paForms[test].count);
  }
  await expect(caller.start({ course, owner, tests: [...paTests] })).rejects.toMatchObject({ code: "FORBIDDEN" });
});

it("binds every choice, authorised owner and the original running deadline on resume and submit", async () => {
  const { active, receipt, keys } = await start();
  vi.setSystemTime(active.deadline - 7_000);
  const resumed = await caller.resume(receipt);
  expect(resumed.deadline).toBe(active.deadline);
  expect(resumed.sections).toEqual(active.sections);
  await expect(caller.resume({ ...receipt, token: receipt.token + "x" })).rejects.toThrow();
  await expect(caller.resume({ ...receipt, course: paCourses[1] })).rejects.toThrow();
  await expect(makeCaller("second@example.test").resume(receipt)).rejects.toThrow();
  await expect(makeCaller(null).available(credentials)).rejects.toThrow();
  await expect(caller.submit({ ...receipt, answers: keys.slice(1) })).rejects.toThrow();
  await expect(caller.submit({ ...receipt, answers: [keys[0].slice(1), ...keys.slice(1)] })).rejects.toThrow();
  owned.delete(paCourses[1]);
  await expect(caller.resume(receipt)).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(caller.submit({ ...receipt, answers: keys })).rejects.toMatchObject({ code: "FORBIDDEN" });
  owned.add(paCourses[1]);
  vi.setSystemTime(active.deadline + 300_001);
  await expect(caller.submit({ ...receipt, answers: keys })).rejects.toThrow(/window/);
  expect(results).toEqual([]);
});

it("respects anonymous token scope, live revocation and the assessment-only boundary", async () => {
  const accessToken = await issueSubscriptionToken({ email: "operator@example.test", examTypes: [credentials.course] });
  const anon = makeCaller(null);
  const request = { ...credentials, accessToken };
  const { owner, tests } = await anon.available(request);
  expect(tests).toEqual(["water", "filtration"]);
  await expect(anon.start({ ...request, owner, tests: [...tests, "collection"] })).rejects.toMatchObject({ code: "FORBIDDEN" });
  const { token } = await anon.start({ ...request, owner, tests });
  const restricted = pennsylvaniaSessionRouter.createCaller({
    user: null, studentEmail: "operator@example.test", assessmentOnlyHasLearnerAccess: false,
    assessmentOnlySession: { candidateEmail: "operator@example.test" },
  } as unknown as TrpcContext);
  await expect(restricted.available(request)).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(restricted.resume({ ...request, owner, token })).rejects.toMatchObject({ code: "FORBIDDEN" });
  owned.clear();
  await expect(anon.resume({ ...request, owner, token })).rejects.toMatchObject({ code: "FORBIDDEN" });
});

it("rejects duplicate, mismatched, foreign, over-limit and insufficient forms", async () => {
  const { active, receipt, keys } = await start();
  const { owner } = receipt;
  for (const tests of [[], ["distribution"], ["water", "water"], ["water", "abc"], Array(9).fill("water")]) {
    await expect(caller.start({ ...credentials, owner, tests: tests as PaTest[] })).rejects.toThrow();
  }
  hidden.add("Network components");
  await expect(caller.start({ ...credentials, owner, tests: [...paTests] })).rejects.toThrow(/reviewed/);
  await expect(caller.resume(receipt)).rejects.toThrow(/changed/);
  await expect(caller.submit({ ...receipt, answers: keys })).rejects.toThrow(/changed/);
  expect(active.sections).toHaveLength(5);
  expect(results).toEqual([]);
});

it("all original session supplements have four distinct options, stable IDs, keys and explanations", () => {
  const extra = Object.values(paSupplements).flat();
  expect(new Set(extra.map(q => q.id)).size).toBe(30);
  for (const q of extra) {
    expect(new Set(q.options).size).toBe(4);
    expect(q.options[q.correctIndex]).toBeTruthy();
    expect(q.explanation?.length).toBeGreaterThan(48);
  }
});

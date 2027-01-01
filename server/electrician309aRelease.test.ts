import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { getTableName, sql, type Table } from "drizzle-orm";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { bookmarks, examResults, flashcardProgressState, purchases, questionAttempts, questionContentSnapshots, questions } from "../drizzle/schema";
import { courseDiscovery } from "../shared/courseDiscovery";
import {
  ELECTRICIAN_309A_MOCK_NUMBERS, ELECTRICIAN_309A_PRACTICE_NUMBERS, ELECTRICIAN_309A_TASK_COUNTS, ELECTRICIAN_309A_TASKS,
} from "../shared/electrician309aBlueprint";
import { INDIVIDUAL_PRICES_CAD } from "../shared/pricingCatalogue";
import { getAllUnlockedExamTypes, TEAM_COURSES_ONTARIO } from "../shared/products";
import { getCoursesForRegion, getCourseSeoPage, getRegionSeoPage } from "../shared/seoCatalog";
import { FREE_EXAM_TYPES } from "./_core/access";
import { buildTutorSystemPrompt } from "./_core/aiTutorPolicy";
import type { TrpcContext } from "./_core/context";
import { ENV } from "./_core/env";
import { selectCommercialAvailability } from "./commercialAvailability";
import { attemptCourseFilter } from "./courseActivityScope";
import { DATA_EXPLORER_COLUMN_CLASSIFICATIONS } from "./dataExplorerColumns";
import { getDb } from "./db";
import { seededRandom, syntheticCards, syntheticMockPool, syntheticPracticeRows, syntheticStoredRows } from "./electrician309a.fixture";
import { parseElectrician309aCards } from "./electrician309aCards";
import { electrician309aPrivateSource } from "./electrician309aPrivate";
import { drawElectrician309aMock, parseElectrician309aMockPool } from "./electrician309aMockPool";
import { issuedMockQuestions, mockOwner, verifyMockSession } from "./mockExamSession";
import { buildDynamicSitemap } from "./blogSsr";
import { STATIC_PAGE_META } from "./pageSsr";
import { appRouter } from "./routers";
import { renderExamFollowupEmail } from "./jobs/examFollowupEmail";
import { wrapEmailHtml } from "./jobs/triggerEngine";
import { isStateMockReserve } from "./stateMockReserve";
import { POST_CUTOVER_CAD_ONLY_PRODUCTS } from "./stripe/legacyUsdCheckout";
import { allowedCourseKeysForOrg, getSubscriptionExamTypes } from "./stripe/subscriptionProducts";
import { stripe } from "./stripe/stripe";
import { invokeTutorLLM } from "./tutorLLM";

vi.mock("./db", () => ({ getDb: vi.fn() }));
vi.mock("./tutorLLM", () => ({ invokeTutorLLM: vi.fn() }));
vi.mock("./tutorTurn", async original => ({ ...await original<typeof import("./tutorTurn")>(),
  executeTutorTurn: vi.fn(async (turn: unknown) => ({ turn })) }));
vi.mock("./analytics", async original => ({ ...await original<typeof import("./analytics")>(), trackEvent: vi.fn().mockResolvedValue(undefined) }));
vi.mock("./stripe/stripe", () => ({ stripe: { checkout: { sessions: { create: vi.fn() } } } }));
vi.mock("./stripe/paymentSchemaReadiness", () => ({ assertIndividualPaymentSchemaReady: vi.fn() }));
// Every test here reads synthetic stored rows through the real loader, against a synthetic release record.
vi.mock("../content/electrician-309a/release.json", async () =>
  ({ default: (await import("./electrician309a.fixture")).syntheticPackage().record }));

type StoredRow = ReturnType<typeof syntheticStoredRows>[number];
type StoredSet = "mock" | "cards";
const COURSE = "electrician-309a";
const dialect = new MySqlDialect();
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
const pool = syntheticMockPool().questions;
const taskOf = new Map(pool.map(row => [row.num, row.task]));
const practiceRows = syntheticPracticeRows();
const reserved = (id: number) => id >= ELECTRICIAN_309A_MOCK_NUMBERS.first && id <= ELECTRICIAN_309A_MOCK_NUMBERS.last;
const isPractice = (id: number) => id >= ELECTRICIAN_309A_PRACTICE_NUMBERS.first && id <= ELECTRICIAN_309A_PRACTICE_NUMBERS.last;

type Filter = Parameters<MySqlDialect["sqlToQuery"]>[0];
const compile = (filter?: Filter) => filter ? dialect.sqlToQuery(filter) : { sql: "", params: [] as unknown[] };
/** Apply only the question-number conditions of a compiled filter. */
function byNumber(where: ReturnType<typeof compile>) {
  const conditions = [...where.sql.matchAll(/`questionNum` (?:(not )?in \(([^)]*)\)|= \?)/g)].map(match => {
    const start = where.sql.slice(0, match.index).split("?").length - 1;
    const size = match[2] ? match[2].split("?").length - 1 : 1;
    return { not: Boolean(match[1]), ids: new Set(where.params.slice(start, start + size)) };
  });
  return (id: number) => conditions.every(({ not, ids }) => ids.has(id) !== not);
}
/** Read one learner's rows from a fake database. The real access code decides who is entitled. */
function useDb(options: { pass?: boolean; visible?: number; attempts?: { questionId: number; times: number }[]; knownIds?: string[]; stored?: (set: StoredSet) => StoredRow[] } = {}) {
  const inserted: { table: unknown; values: any }[] = [];
  const filters: { table: unknown; sql: string; params: unknown[] }[] = [];
  const answer = (source: unknown, fields: Record<string, unknown> | undefined, where: ReturnType<typeof compile>) => {
    // Compare names: one test reloads the modules, which makes new table objects.
    const table = [purchases, questions, questionAttempts, questionContentSnapshots, flashcardProgressState].find(known => getTableName(known) === getTableName(source as Table));
    if (table === purchases) return options.pass ? [{
      id: 1, email: "learner@example.test", productKey: COURSE, status: "active",
      accessExpiresAt: new Date(Date.now() + 86_400_000), createdAt: new Date(),
    }] : [];
    if (table === questions) {
      if (fields && "questionCount" in fields) return [{ bankKey: COURSE, questionCount: options.visible ?? 500 }];
      const wanted = byNumber(where);
      const rows = practiceRows.slice(0, options.visible ?? 500).filter(row => wanted(row.questionNum));
      return fields && "total" in fields ? [{ total: rows.length }] : rows;
    }
    if (table === questionAttempts && fields && "times" in fields) {
      return (options.attempts ?? []).map(row => ({ questionNum: row.questionId, times: row.times }));
    }
    if (table === questionContentSnapshots) {
      const set = (["mock", "cards"] as const).find(name => where.params.includes(`electrician-309a-${name}`));
      if (!set || !where.params.includes("electrician-309a-20270101-private")) return [];
      return (options.stored ?? syntheticStoredRows)(set);
    }
    if (table === flashcardProgressState && options.knownIds) {
      return [{ id: 1, email: "learner@example.test", examType: COURSE, knownIds: JSON.stringify(options.knownIds), totalCards: 200 }];
    }
    return [];
  };
  const db: any = {
    select: (fields?: Record<string, unknown>) => ({ from: (table: unknown) => {
      let where = compile();
      const chain: any = { then: (resolve: (rows: unknown) => unknown, reject: (error: unknown) => unknown) =>
        Promise.resolve().then(() => answer(table, fields, where)).then(resolve, reject) };
      for (const step of ["innerJoin", "leftJoin", "orderBy", "groupBy", "limit", "for"]) chain[step] = () => chain;
      chain.as = (name: string) => new Proxy({}, { get: (_target, field) => field === "getSQL" ? () => sql.raw(name) : sql.raw(`${name}.${String(field)}`) });
      chain.where = (filter?: Filter) => { where = compile(filter); filters.push({ table, ...where }); return chain; };
      return chain;
    } }),
    insert: (table: unknown) => ({ values: async (values: unknown) => { inserted.push({ table, values }); return [{ insertId: 1 }]; } }),
    transaction: async (work: (tx: unknown) => Promise<unknown>) => work(db),
  };
  vi.mocked(getDb).mockResolvedValue(db);
  return { inserted, filters };
}

const context = (learner: boolean) => ({
  user: null, studentEmail: learner ? "learner@example.test" : null,
  req: { headers: { host: "echeloninstitute.ca", origin: "https://echeloninstitute.ca" }, protocol: "https", get: () => undefined, ip: "127.0.0.1" },
  res: { setHeader: vi.fn(), cookie: vi.fn() },
}) as unknown as TrpcContext;
const visitor = () => appRouter.createCaller(context(false));
const learner = () => appRouter.createCaller(context(true));
const owner = () => mockOwner({ userId: null, studentEmail: "learner@example.test" });

beforeEach(() => {
  vi.clearAllMocks();
  ENV.cookieSecret = "unit-test-secret-not-production";
});
afterEach(() => vi.mocked(Math.random).mockRestore?.());

describe("309A mock exam", () => {
  it("starts 300 seeded mocks, each with the official count for every task and no practice question", async () => {
    useDb({ pass: true });
    vi.spyOn(Math, "random").mockImplementation(seededRandom(20270101));
    const caller = learner();
    let largest = 0;
    for (let draw = 0; draw < 300; draw++) {
      const mock = await caller.exam.startMock({ courseKey: COURSE });
      const ids = mock.questions.map(question => question.id);
      expect(new Set(ids).size).toBe(100);
      expect(ids.every(reserved)).toBe(true);
      expect(ids.some(isPractice)).toBe(false);
      const counts: Record<string, number> = {};
      for (const id of ids) counts[taskOf.get(id)!] = (counts[taskOf.get(id)!] ?? 0) + 1;
      expect(counts).toEqual(ELECTRICIAN_309A_TASK_COUNTS);
      expect(mock).toMatchObject({ duration: 14_400, examType: COURSE, preview: false });
      largest = Math.max(largest, mock.token.length);
    }
    // The signed session, including every question and solution, must fit its limit.
    expect(largest).toBeLessThan(64_000);
  }, 120_000);

  it("sends no answer, explanation or working while the mock is open", async () => {
    useDb({ pass: true });
    const mock = await learner().exam.startMock({ courseKey: COURSE });
    expect(JSON.stringify(mock.questions)).not.toMatch(/PRIVATE|correctIndex|explanation|steps|"task"/);
    const drawn = mock.questions.filter(question => question.diagramId);
    expect(drawn.every(question => question.diagramId === "E05")).toBe(true);
  });

  it("prefers questions the learner has not met in an earlier submitted mock", async () => {
    const first = drawElectrician309aMock(parseElectrician309aMockPool(syntheticMockPool()).questions, new Map(), seededRandom(1));
    const { filters } = useDb({ pass: true, attempts: first.map(question => ({ questionId: question.id, times: 1 })) });
    const mock = await learner().exam.startMock({ courseKey: COURSE });
    const seen = new Set(first.map(question => question.id));
    expect(mock.questions.filter(question => seen.has(question.id))).toEqual([]);
    const lookup = filters.find(filter => filter.table === questionAttempts && filter.params.includes("mock"))!;
    expect(lookup.params).toEqual(expect.arrayContaining(["learner@example.test", COURSE, "mock", 1001]));
  });

  it("runs out of fresh questions only after three mocks", () => {
    const { questions: all } = parseElectrician309aMockPool(syntheticMockPool());
    const times = new Map<number, number>();
    const random = seededRandom(7);
    for (let form = 1; form <= 4; form++) {
      for (const question of drawElectrician309aMock(all, times, random)) times.set(question.id, (times.get(question.id) ?? 0) + 1);
      expect(Math.max(...times.values())).toBe(form < 4 ? 1 : 2);
    }
    expect(times.size).toBe(300);
  });

  it("needs a pass", async () => {
    useDb();
    for (const caller of [visitor(), learner()]) {
      await expect(caller.exam.startMock({ courseKey: COURSE })).rejects.toMatchObject({ code: "FORBIDDEN" });
    }
  });

  it("refuses a short pool and never fills the gap", () => {
    const { questions: all } = parseElectrician309aMockPool(syntheticMockPool());
    const short = all.filter(question => question.task !== "C-21");
    expect(() => drawElectrician309aMock(short, new Map(), seededRandom(1))).toThrow("C-21");
    expect(() => drawElectrician309aMock([])).toThrow();
  });

  it("scores, saves and reviews a finished mock, then lets the tutor open only its questions", async () => {
    const { inserted } = useDb({ pass: true });
    const caller = learner();
    const mock = await caller.exam.startMock({ courseKey: COURSE });
    const issued = issuedMockQuestions(verifyMockSession(mock.token, owner()))!;
    const key = new Map(issued.map(question => [question.questionNum, question.correctIndex]));
    const answers = mock.questions.map((question, index) => ({
      questionNum: question.id, selectedIndex: index < 70 ? key.get(question.id)! : (key.get(question.id)! + 1) % 4,
    }));
    const result = await caller.exam.submitMock({ sessionToken: mock.token, sessionId: mock.sessionId, examType: COURSE, bankKey: COURSE, answers });
    expect(result).toMatchObject({ score: 70, total: 100, pct: 70, passed: true, persisted: true, unavailableCount: 0 });
    expect(result.review).toHaveLength(100);
    expect(result.review.every(item => item.correctIndex === key.get(item.questionNum) && item.explanation?.startsWith("PRIVATE"))).toBe(true);
    expect(Object.fromEntries(Object.entries(result.moduleBreakdown).map(([name, value]) => [name[0], value.total])))
      .toEqual({ A: 11, B: 28, C: 30, D: 21, E: 10 });
    const saved = inserted.find(row => row.table === examResults)!.values;
    expect(saved).toMatchObject({ examType: COURSE, courseKey: COURSE, bankKey: COURSE, score: 70, passed: "yes", stream: null });
    const attempts = inserted.find(row => row.table === questionAttempts)!.values;
    expect(attempts).toHaveLength(100);
    expect(attempts.every((row: { questionId: number; quizMode: string }) => reserved(row.questionId) && row.quizMode === "mock")).toBe(true);

    const review = { examType: COURSE, messages: [{ role: "user" as const, content: "Why?" }], mockSessionToken: mock.token, mockReviewToken: result.reviewToken };
    const reply = await caller.tutor.chat({ ...review, questionNum: answers[0].questionNum }) as unknown as { turn: { systemPrompt: string } };
    expect(reply.turn.systemPrompt).toContain("PRIVATE explanation.");
    const other = pool.find(row => !key.has(row.num))!;
    await expect(caller.tutor.chat({ ...review, questionNum: other.num })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("fails one answer short of 70 percent", async () => {
    useDb({ pass: true });
    const mock = await learner().exam.startMock({ courseKey: COURSE });
    const key = new Map(issuedMockQuestions(verifyMockSession(mock.token, owner()))!.map(question => [question.questionNum, question.correctIndex]));
    const result = await learner().exam.submitMock({ sessionToken: mock.token, sessionId: mock.sessionId, examType: COURSE, bankKey: COURSE,
      answers: mock.questions.map((question, index) => ({ questionNum: question.id, selectedIndex: index < 69 ? key.get(question.id)! : null })) });
    expect(result).toMatchObject({ score: 69, passed: false });
  });

  it("never lets the tutor open a reserved question outside a finished mock", async () => {
    useDb({ pass: true });
    await expect(learner().tutor.chat({ examType: COURSE, questionNum: pool[0].num, messages: [{ role: "user", content: "Explain it" }] }))
      .rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(invokeTutorLLM).not.toHaveBeenCalled();
  });
});

describe("309A mock pool file", () => {
  const edit = (change: (file: ReturnType<typeof syntheticMockPool>) => void) => {
    const file = syntheticMockPool();
    change(file);
    return () => parseElectrician309aMockPool(file);
  };

  it("accepts 300 complete questions, three for each place on the exam", () => {
    const parsed = parseElectrician309aMockPool(syntheticMockPool());
    expect(parsed.questions).toHaveLength(300);
    expect(parsed.questions.find(question => question.diagramId)?.diagramId).toBe("E05");
  });

  it.each<[string, (file: ReturnType<typeof syntheticMockPool>) => void]>([
    ["a missing question", file => { file.questions.pop(); }],
    ["a practice number", file => { file.questions[0].num = 1001; }],
    ["a repeated number", file => { file.questions[1].num = file.questions[0].num; }],
    ["a repeated question", file => { file.questions[1].question = file.questions[0].question; }],
    ["an unknown task", file => { file.questions[0].task = "F-1"; }],
    ["a task moved to another task", file => { Object.assign(file.questions[0], { task: "A-2", subtask: "A-2.01" }); }],
    ["a wrong module label", file => { file.questions[0].module = "A"; }],
    ["a wrong sub-task", file => { file.questions[0].subtask = "B-7.01"; }],
    ["three options", file => { file.questions[0].options.pop(); }],
    ["a repeated option", file => { file.questions[0].options[1] = file.questions[0].options[0]; }],
    ["an answer outside the options", file => { file.questions[0].correctIndex = 4; }],
    ["an empty explanation", file => { file.questions[0].explanation = ""; }],
    ["old step names", file => { file.questions[0].steps = [{ label: "x", content: "y" }] as never; }],
    ["a calculation with no working", file => { file.questions[0].steps = []; }],
    ["an unknown drawing", file => { file.questions[0].diagramId = "309A-D01"; }],
    ["an extra field", file => { Object.assign(file.questions[0], { note: "x" }); }],
  ])("rejects a file with %s", (_name, change) => expect(edit(change)).toThrow());

  it.each<[string, (set: StoredSet) => StoredRow[]]>([
    ["missing", () => []],
    ["altered", set => syntheticStoredRows(set).map((row, index) => index ? row : { ...row, payload: row.payload.replace("Synthetic", "Changed") })],
  ])("keeps practice open and refuses the mock and cards while the stored rows are %s", async (_name, stored) => {
    // Start from a mock issued while the rows were good, as after a restart.
    useDb({ pass: true });
    const mock = await learner().exam.startMock({ courseKey: COURSE });
    const submission = {
      sessionToken: mock.token, sessionId: mock.sessionId, examType: COURSE, bankKey: COURSE,
      answers: mock.questions.map(question => ({ questionNum: question.id, selectedIndex: 0 })),
    } as const;
    const { reviewToken } = await learner().exam.submitMock(submission);
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.resetModules();
    try {
      // One at a time: parallel first imports can each create their own copy of a module.
      const { appRouter: router } = await import("./routers");
      const { getDb: db } = await import("./db");
      const { ENV: env } = await import("./_core/env");
      const { inserted } = useDb({ pass: true, stored });
      const connection = await getDb();
      vi.mocked(db).mockResolvedValue(connection);
      env.cookieSecret = "unit-test-secret-not-production";
      const caller = router.createCaller(context(true));
      await expect(caller.exam.startMock({ courseKey: COURSE })).rejects.toMatchObject({
        code: "PRECONDITION_FAILED", message: expect.stringContaining("temporarily unavailable"),
      });
      // A finished mock is refused before anything is written, so the learner can send it again.
      await expect(caller.exam.submitMock(submission)).rejects.toMatchObject({ code: "PRECONDITION_FAILED", message: expect.stringContaining("Your answers remain in this tab") });
      expect(inserted).toEqual([]);
      // The tutor says to try again. It must not blame the question.
      await expect(caller.tutor.chat({
        examType: COURSE, questionNum: mock.questions[0].id, messages: [{ role: "user", content: "Why?" }],
        mockSessionToken: mock.token, mockReviewToken: reviewToken,
      })).rejects.toMatchObject({ code: "PRECONDITION_FAILED", message: expect.stringContaining("try again in a minute") });
      expect((await caller.quiz.getQuestions({ bankKey: COURSE })).locked).toBe(false);
      expect(await caller.flashcard.getWrittenCards({ courseKey: COURSE })).toEqual({ available: false, locked: false, total: 0, cards: [] });
      expect(errors.mock.calls.flat().join("\n")).not.toMatch(/Synthetic|PRIVATE|Changed/);
    } finally {
      errors.mockRestore();
      vi.resetModules();
    }
  }, 60_000);
});

describe("309A private rows", () => {
  const parse = (items: unknown[]) => items;
  /** How many times the rows were read, and a way to change what the next read finds. */
  function rowsDb(read: () => Promise<StoredRow[]>) {
    const reads = vi.fn(read);
    const chain = { from: () => chain, where: () => chain, orderBy: reads };
    vi.mocked(getDb).mockResolvedValue({ select: () => chain } as never);
    return reads;
  }
  beforeEach(() => { vi.spyOn(console, "error").mockImplementation(() => undefined); });
  afterEach(() => { vi.useRealTimers(); vi.mocked(console.error).mockRestore(); });

  it("reads nothing until first use, once for requests that arrive together, and never again", async () => {
    let finish!: () => void;
    const reads = rowsDb(() => new Promise(resolve => { finish = () => resolve(syntheticStoredRows("mock")); }));
    const source = electrician309aPrivateSource("mock", parse);
    expect(getDb).not.toHaveBeenCalled();
    const waiting = Promise.all([source(), source(), source()]);
    await vi.waitFor(() => expect(reads).toHaveBeenCalledOnce());
    const late = source();
    finish();
    const results = [...await waiting, await late, await source()];
    expect(results[0]).toHaveLength(300);
    expect(results.every(result => result === results[0])).toBe(true);
    expect(reads).toHaveBeenCalledOnce();
  });

  it.each<[string, () => Promise<StoredRow[]>]>([
    ["a database error", async () => { throw new Error("synthetic outage"); }],
    ["rows not loaded yet", async () => []],
    ["a read that never answers", () => new Promise(() => undefined)],
  ])("after %s it waits 30 seconds, then loads", async (_name, broken) => {
    vi.useFakeTimers();
    let read = broken;
    const reads = rowsDb(() => read());
    const source = electrician309aPrivateSource("cards", parse);
    const first = Promise.all([source(), source()]);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(await first).toEqual([null, null]);
    read = async () => syntheticStoredRows("cards");
    await vi.advanceTimersByTimeAsync(9_000);
    expect(await source()).toBeNull();
    expect(reads).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(21_000);
    expect(await source()).toHaveLength(168);
    expect(reads).toHaveBeenCalledTimes(2);
  });

  it("treats an unavailable database as a failed load", async () => {
    vi.mocked(getDb).mockResolvedValue(null);
    expect(await electrician309aPrivateSource("cards", parse)()).toBeNull();
  });

  it.each<[string, (rows: StoredRow[]) => StoredRow[] | void]>([
    ["edited text", rows => { rows[3].payload = rows[3].payload.replace("Synthetic", "Changed"); }],
    ["edited text with a matching new hash", rows => { rows[3].payload = rows[3].payload.replace("Synthetic", "Changed"); rows[3].contentHash = sha256(rows[3].payload); }],
    ["a missing row", rows => { rows.pop(); }],
    ["an extra row", rows => { rows.push(rows[0]); }],
    ["two rows swapped", rows => { [rows[0].questionNum, rows[1].questionNum] = [rows[1].questionNum, rows[0].questionNum]; }],
  ])("refuses the whole set for %s and logs no content", async (_name, change) => {
    const rows = syntheticStoredRows("mock");
    rowsDb(async () => change(rows) ?? rows);
    expect(await electrician309aPrivateSource("mock", parse)()).toBeNull();
    expect(console.error).toHaveBeenCalledOnce();
    expect(vi.mocked(console.error).mock.calls.flat().join()).not.toMatch(/Synthetic|PRIVATE|Changed/);
  });

  it("never reaches the admin data explorer", () => {
    expect(DATA_EXPLORER_COLUMN_CLASSIFICATIONS["question-content-snapshots"].restricted).toEqual(expect.arrayContaining(["payload", "contentHash"]));
  });
});

describe("309A access", () => {
  it("has no free switch", () => {
    expect([...FREE_EXAM_TYPES]).toEqual([]);
  });

  it("gives an anonymous visitor the same 15 practice questions and nothing that needs a pass", async () => {
    useDb();
    const preview = await visitor().quiz.getQuestions({ bankKey: COURSE });
    expect(preview).toMatchObject({ locked: true, total: 500, trialLimit: 15 });
    expect(preview.questions).toHaveLength(15);
    // Three questions from each of the five sections, lowest numbers first.
    expect(preview.questions.map(question => question.id).sort((a, b) => a - b)).toEqual(Array.from({ length: 15 }, (_, i) => 1001 + i));
    for (const filter of [{}, { calcOnly: true }, { module: ELECTRICIAN_309A_TASKS[0].module }, { excludeIds: [1001, 1002, 1003] }, { resumeIds: [1400, 1401] }]) {
      const page = await visitor().quiz.getRandomQuestions({ bankKey: COURSE, ...filter });
      expect(page.locked).toBe(true);
      expect(page.questions.length).toBeLessThanOrEqual(15);
    }
    // Every paged read is limited to the same 15 numbers before any other filter.
    const { filters } = useDb();
    await visitor().quiz.getRandomQuestions({ bankKey: COURSE, difficulty: "hard" });
    const paged = filters.filter(filter => filter.table === questions && /`questionNum` in \(/.test(filter.sql));
    expect(paged.length).toBeGreaterThan(0);
    for (const filter of paged) {
      expect(filter.params.filter((value): value is number => typeof value === "number" && isPractice(value)).sort((a, b) => a - b))
        .toEqual(Array.from({ length: 15 }, (_, i) => 1001 + i));
    }
    // No other surface may add a question, also where it leaves calculations out.
    for (const [surface, size] of [["practice", 15], ["mock", 15], ["flashcards", 13]] as const) {
      const ids = (await visitor().quiz.getQuestions({ bankKey: COURSE, previewSurface: surface })).questions.map(question => question.id);
      expect(ids, surface).toHaveLength(size);
      expect(ids.filter(id => id > 1015), surface).toEqual([]);
    }
    const cards = await visitor().flashcard.getWrittenCards({ courseKey: COURSE });
    expect(cards).toEqual({ available: true, locked: true, total: 168, cards: [] });
    await expect(visitor().tutor.chat({ examType: COURSE, questionNum: 1400, messages: [{ role: "user", content: "Explain it" }] }))
      .rejects.toMatchObject({ code: "FORBIDDEN" });
    const tutor = await visitor().tutor.chat({ examType: COURSE, questionNum: 1001, messages: [{ role: "user", content: "Explain it" }] }) as any;
    expect(tutor.turn.quotaOptions).toMatchObject({ limit: 10, window: "lifetime", scopeExamType: COURSE });
  });

  it("never offers more than the 15 preview questions through Quick 10", async () => {
    useDb();
    const quick = await visitor().quick10.start({ courseKey: COURSE });
    expect(quick.locked).toBe(true);
    expect(quick.questions).toHaveLength(10);
    expect(quick.questions.every(question => question.id <= 1015)).toBe(true);
    expect(JSON.stringify(quick.questions)).not.toMatch(/PRACTICE explanation|correctIndex/);
  });

  it("gives a pass holder the whole practice bank, the mock, the cards and the paid tutor allowance", async () => {
    useDb({ pass: true });
    const caller = learner();
    const practice = await caller.quiz.getQuestions({ bankKey: COURSE });
    expect(practice).toMatchObject({ locked: false, total: 500 });
    expect(practice.questions.length).toBe(200);
    expect(practice.questions.every(question => isPractice(question.id))).toBe(true);
    expect((await caller.quiz.getRandomQuestions({ bankKey: COURSE })).locked).toBe(false);
    expect((await caller.quick10.start({ courseKey: COURSE })).locked).toBe(false);
    expect((await caller.exam.startMock({ courseKey: COURSE })).questions).toHaveLength(100);
    expect((await caller.flashcard.getWrittenCards({ courseKey: COURSE })).cards).toEqual(syntheticCards());
    const tutor = await caller.tutor.chat({ examType: COURSE, questionNum: 1400, messages: [{ role: "user", content: "Explain it" }] }) as any;
    expect(tutor.turn.quotaOptions.window).toBeUndefined();
    expect(tutor.turn.systemPrompt).toContain("PRACTICE explanation 1400");
    expect((await caller.access.auditMyEntitlements()).unlockedExamTypes).toEqual([COURSE]);
  });

  it("returns no reserved question from any practice route", async () => {
    useDb({ pass: true });
    const caller = learner();
    const seen = [
      ...(await caller.quiz.getQuestions({ bankKey: COURSE })).questions,
      ...(await caller.quiz.getRandomQuestions({ bankKey: COURSE, resumeIds: [pool[0].num, 1002] })).questions,
      ...(await caller.quick10.start({ courseKey: COURSE })).questions,
    ];
    expect(seen.some(question => reserved(question.id))).toBe(false);
    expect(seen.length).toBeGreaterThan(0);
    await expect(caller.quiz.getInteractiveQuestions({ bankKey: COURSE })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(isStateMockReserve(COURSE, pool[0].num)).toBe(true);
    expect(isStateMockReserve(COURSE, 1001)).toBe(false);
    expect(isStateMockReserve("oit", pool[0].num)).toBe(false);
  });

  it("no longer has the public endpoints that returned answers", () => {
    const procedures = Object.keys((appRouter as unknown as { _def: { procedures: Record<string, unknown> } })._def.procedures);
    expect(procedures.filter(name => /electricianReview|get309A/i.test(name))).toEqual([]);
    const sources = (directory: string): string[] => readdirSync(directory, { withFileTypes: true }).flatMap(entry =>
      entry.isDirectory() ? sources(`${directory}/${entry.name}`) : /\.tsx?$/.test(entry.name) && !/\.test\./.test(entry.name) ? [`${directory}/${entry.name}`] : []);
    for (const file of sources("server")) {
      const source = readFileSync(file, "utf8");
      expect(source, file).not.toMatch(/get309A(?:BetaPractice|PublicPreview|BetaMetadata|Diagnostic)/);
      expect(source, file).not.toMatch(/certificationQuestions|certificationBankVersions/);
    }
  });

  it("keeps the private content out of client, shared and build code", () => {
    const walk = (directory: string, tests = false): string[] => readdirSync(directory, { withFileTypes: true }).flatMap(entry =>
      entry.isDirectory() ? walk(`${directory}/${entry.name}`, tests) : /\.(?:ts|tsx)$/.test(entry.name) && (tests || !/\.test\./.test(entry.name)) ? [`${directory}/${entry.name}`] : []);
    for (const file of [...walk("client/src"), ...walk("shared")]) {
      expect(readFileSync(file, "utf8"), file).not.toMatch(/(?:from|import\()\s*["'`][^"'`]*(?:server\/|private\/)?electrician309a(?:MockPool|Cards|Private|\.fixture)/);
    }
    // Only the release script, its checks, the source list that skips it and the dev server's
    // deny list may name the folder. Client tests count: one that reads the package tends to quote
    // it, and skips without a word in CI.
    for (const file of [...walk("client/src", true), ...walk("shared", true), ...walk("server"), "scripts/buildServer.ts"]) {
      expect(readFileSync(file, "utf8"), file).not.toContain("electrician-309a-private");
    }
  });
});

describe("309A learner history", () => {
  it("leaves answers to retired numbers out of everything that reads the course's history", async () => {
    const filter = compile(attemptCourseFilter(COURSE));
    expect(filter.sql).toMatch(/`questionId` >= \?/);
    expect(filter.params).toEqual([COURSE, "electrician-309a-demo", 1001]);
    // Other courses keep low question numbers.
    expect(compile(attemptCourseFilter("class2-water")).sql).not.toMatch(/`questionId` >= \?/);

    const { filters } = useDb({ pass: true });
    const caller = learner();
    await caller.quiz.getMissedQuestions({ examType: COURSE });
    await caller.quiz.getAttemptStats({ examType: COURSE });
    await caller.dashboard.missedQuestions({ examType: COURSE });
    await caller.dashboard.lowConfidenceQuestions({ examType: COURSE });
    const lists = filters.filter(row => row.table === questionAttempts);
    expect(lists).toHaveLength(4);
    for (const row of lists) expect(row.params).toContain(1001);
    expect(await caller.quiz.getWrongCountForQuestion({ examType: COURSE, questionId: 12 })).toEqual({ count: 0 });

    await caller.dashboard.studyPlan({ examType: COURSE });
    expect(filters.find(row => row.table === bookmarks)!.params).toContain(1001);
  });

  it("does not carry a known card from the retired deck into the written deck", async () => {
    useDb({ pass: true, knownIds: ["12", "480", "309A-F-002"] });
    expect(await learner().flashcard.getProgress({ examType: COURSE })).toEqual({ knownIds: ["309A-F-002"], totalCards: 168 });
    expect((await learner().flashcard.getAllProgress()).progress[COURSE]).toEqual({ knownCount: 1, totalCards: 168 });
    useDb({ pass: true, knownIds: ["12", "480"] });
    expect((await learner().flashcard.getAllProgress()).progress).toEqual({});
  });

  it("opens the revision plan to pass holders only", async () => {
    useDb();
    expect(await learner().dashboard.revisionPlan({ courseKey: COURSE })).toEqual([]);
    const { filters } = useDb({ pass: true });
    await learner().dashboard.revisionPlan({ courseKey: COURSE });
    expect(filters.some(row => row.table === questions && row.params.includes(COURSE))).toBe(true);
  });
});

describe("309A flashcard file", () => {
  it.each<[string, (cards: ReturnType<typeof syntheticCards>) => void]>([
    ["a plain number ID", cards => { cards[0].id = "12"; }],
    ["a repeated ID", cards => { cards[1].id = cards[0].id; }],
    ["a blank side", cards => { cards[0].back = " "; }],
    ["a wrong module", cards => { cards[0].module = "A"; }],
  ])("rejects %s", (_name, change) => {
    const cards = syntheticCards();
    change(cards);
    expect(() => parseElectrician309aCards(cards)).toThrow();
  });
});

describe("309A sale", () => {
  const buy = () => visitor().stripe.createCheckoutSession({ productKey: COURSE, email: "buyer@example.test" });

  it("refuses checkout until 100 practice questions are visible, then charges CA$99 once", async () => {
    vi.mocked(stripe.checkout.sessions.create).mockResolvedValue({ url: "https://checkout.example.test/session" } as never);
    for (const visible of [0, 99]) {
      useDb({ visible });
      await expect(buy()).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    }
    expect(stripe.checkout.sessions.create).not.toHaveBeenCalled();
    useDb({ visible: 100 });
    await buy();
    const session = vi.mocked(stripe.checkout.sessions.create).mock.lastCall![0]!;
    expect(session.mode).toBe("payment");
    expect(session.line_items).toHaveLength(1);
    expect(session.line_items![0]).toMatchObject({ quantity: 1, price_data: {
      currency: "cad", unit_amount: 9900, product_data: { name: "Ontario 309A Construction Electrician Pass" },
    } });
    expect(session.metadata).toMatchObject({ product_key: COURSE });
  });

  it("is an individual CAD pass, outside All-Access, every team plan and every tier", () => {
    expect(selectCommercialAvailability([{ key: COURSE }], new Map([[COURSE, 500]]))).toEqual([{ key: COURSE, questionCount: 500 }]);
    expect(INDIVIDUAL_PRICES_CAD[COURSE]).toBe(9900);
    expect(POST_CUTOVER_CAD_ONLY_PRODUCTS).toContain(COURSE);
    expect(getAllUnlockedExamTypes([COURSE])).toEqual([COURSE]);
    expect(getAllUnlockedExamTypes(["bundle-all-access"])).not.toContain(COURSE);
    for (const tier of ["class1", "class2", "class3", "class4", "all-access"] as const) {
      for (const province of ["ontario", "western"] as const) expect(getSubscriptionExamTypes(tier, province)).not.toContain(COURSE);
      expect(allowedCourseKeysForOrg(tier, "ontario")).not.toContain(COURSE);
    }
    expect(TEAM_COURSES_ONTARIO.some(course => course.key === COURSE)).toBe(false);
  });
});

describe("309A public pages", () => {
  const page = getCourseSeoPage(COURSE)!;

  it("describes an Ontario Red Seal trade, not an entry-level operator exam", () => {
    expect(page).toMatchObject({
      heading: "Ontario 309A Construction Electrician Exam Prep", levelLabel: "Red Seal trade certification",
      trackLabel: "Construction Electrician", priceCAD: 9900, currency: "cad", formulaPath: "/electrician-309a-formulas",
    });
    expect(page.title + page.description).not.toContain("Ontario Ontario");
    const { guidance } = courseDiscovery(page, false);
    expect(guidance.href).toContain("red-seal.ca");
    expect(guidance.also?.href).toContain("skilledtradesontario.ca");
    expect(JSON.stringify(guidance)).not.toMatch(/OWWCO|[Ww]ater/);
    const html = STATIC_PAGE_META.find(meta => meta.path === page.path)!.bodyHtml!;
    for (const text of ["CA$99 CAD", "red-seal.ca", "skilledtradesontario.ca", "not affiliated with Skilled Trades Ontario, the Red Seal Program or CSA", "does not reproduce or drill Canadian Electrical Code"]) {
      expect(html).toContain(text);
    }
  });

  it("stays out of the Ontario water operator list", () => {
    expect(getCoursesForRegion(getRegionSeoPage("ontario")!).some(course => course.courseKey === COURSE)).toBe(false);
    expect(STATIC_PAGE_META.find(meta => meta.path === "/canada/ontario")!.bodyHtml).not.toContain("309");
  });

  it("gives search engines one course page in the sitemap", async () => {
    vi.mocked(getDb).mockResolvedValue(null as never);
    const sitemap = await buildDynamicSitemap("echeloninstitute.ca");
    expect(sitemap).toContain("<loc>https://echeloninstitute.ca/courses/electrician-309a</loc>");
    expect(sitemap).not.toContain("<loc>https://echeloninstitute.ca/electrician-309a</loc>");
    for (const tool of ["mock", "flashcards", "formulas"]) expect(sitemap).toContain(`<loc>https://echeloninstitute.ca/electrician-309a-${tool}</loc>`);
  });

  it("never calls the course or its mock exam free", () => {
    for (const meta of STATIC_PAGE_META) {
      const copy = [meta.title, meta.description, meta.bodyHtml, meta.jsonLd].join(" ");
      expect(copy, meta.path).not.toMatch(/(?<!\b15 )free (?:Ontario )?309A|309A practice and mock exams are free|309A[^.]{0,40} exams? (?:is|are) free/i);
    }
  });
});

describe("309A emails", () => {
  it("writes to an electrician, not a water operator", () => {
    expect(wrapEmailHtml("Keep going.", "Study note", true)).not.toMatch(/water|operator/i);
    expect(wrapEmailHtml("Keep going.", "Study note")).toContain("water &amp; wastewater operators");
    const followup = (courseKey: string) => renderExamFollowupEmail({
      courseKey, courseName: "Course", examDate: new Date("2027-03-01T12:00:00Z"), isReminder: false, locale: "en",
    }).html;
    expect(followup(COURSE)).toContain("the next candidates");
    expect(followup("class1-water")).toContain("the next operators");
  });
});

describe("309A tutor", () => {
  it("adds electrical rules for electricians only", () => {
    const base = { courseName: "Course", examFamily: "ontario" as const, question: null, selectedIndex: null, patternMode: false, recentPerformance: [] };
    const electrician = buildTutorSystemPrompt({ ...base, courseKey: COURSE, subject: "construction_electrician" });
    for (const rule of ["line or a phase value", "1.73 for root 3", "kVA", "round-trip conductor length", "Never give steps for working on energized equipment", "their own copy of the code book"]) {
      expect(electrician).toContain(rule);
    }
    const operator = buildTutorSystemPrompt({ ...base, courseKey: "class1-water", subject: "water_operator" });
    expect(operator).not.toMatch(/root 3|code book|energized/);
    expect(operator).toContain("a working operator studying on mobile");
  });
});

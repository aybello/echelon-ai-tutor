import { readFileSync } from "node:fs";
import { getCourseByKey } from "../shared/courseRegistry";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { questionAttempts, questions } from "../drizzle/schema";
import { reviewedClarifications as clarifications } from "./examFormatClarifications";
import { quick10Router } from "./routers/quick10Router";
import { buildPreviewSample, previewRowsForBank, quizRouter } from "./routers/quizRouter";
import { getAccessibleCoursesForIdentity, resolveAccessForRequest } from "./_core/accessService";
import { issuePracticeReceipt, practiceIdentity } from "./practiceQuestionReceipt";
import { resolveLearningIdentity } from "./_core/learningIdentity";
import { resolveAttemptAttribution } from "./teams/attemptAttribution";
import { resolvePrimaryStudyFocus } from "./_core/studyFocus";
import { getDb } from "./db";
import { FREE_TRIAL_LIMIT } from "./_core/access";
import type { TrpcContext } from "./_core/context";

vi.mock("./db", () => ({ getDb: vi.fn() }));
vi.mock("./_core/accessService", async importOriginal => ({ ...await importOriginal<typeof import("./_core/accessService")>(), resolveAccessForRequest: vi.fn(), getAccessibleCoursesForIdentity: vi.fn() }));
vi.mock("./practiceQuestionReceipt", async importOriginal => ({ ...await importOriginal<typeof import("./practiceQuestionReceipt")>(), practiceIdentity: vi.fn(), issuePracticeReceipt: vi.fn() }));
vi.mock("./_core/learningIdentity", () => ({ resolveLearningIdentity: vi.fn() }));
vi.mock("./teams/attemptAttribution", async importOriginal => ({ ...await importOriginal<typeof import("./teams/attemptAttribution")>(), resolveAttemptAttribution: vi.fn() }));
vi.mock("./_core/studyFocus", () => ({ resolvePrimaryStudyFocus: vi.fn() }));
vi.mock("./_core/access", async importOriginal => ({ ...await importOriginal<typeof import("./_core/access")>(), resolveEntitlementsByEmail: vi.fn(async () => ({ unlockedExamTypes: ["class1-water"] })) }));
vi.mock("./routers/quizRouter", async importOriginal => ({ ...await importOriginal<typeof import("./routers/quizRouter")>(), quizRouter: { createCaller: vi.fn() } }));

const MODULES = ["Network", "Hydraulics", "Storage", "Quality"];
/** 60 question rows in four modules, with the secret fields filled in so a leak would show. */
const bankRows = Array.from({ length: 60 }, (_, i) => ({
  id: i + 1, bankKey: "class1-water", questionNum: i + 1, module: MODULES[i % 4], difficulty: "medium",
  question: `Question ${i + 1}?`, options: JSON.stringify(["A", "B", "C", "D"]), correctIndex: 2,
  explanation: `SECRET-EXPLANATION-${i + 1}`, steps: JSON.stringify([{ l: "s", c: "SECRET-STEP" }]), tip: "SECRET-TIP",
  isCalc: "no", topic: `Topic ${i % 4}`, cognitiveLevel: "recall",
}));

/** A tiny stand-in for the database: each table returns the rows it was given. */
function fakeDb(rowsByTable: Map<unknown, unknown[]>, roundAttempts?: unknown[]) {
  return {
    select: (fields?: Record<string, unknown>) => ({
      from: (table: unknown) => {
        const chain: Record<string, unknown> = {};
        for (const m of ["where", "orderBy", "limit", "innerJoin", "groupBy"]) chain[m] = () => chain;
        // A review read must select its own private comparison fields. Returning
        // every column here would mask a query that forgot the prompt or options.
        chain.then = (resolve: (v: unknown) => unknown) => {
          if (roundAttempts && table === questionAttempts && fields?.correct && !fields.createdAt) return resolve(roundAttempts);
          const rows = rowsByTable.get(table) ?? [];
          if (table !== questions || !fields) return resolve(rows);
          return resolve(rows.map(row => Object.fromEntries(Object.entries(row as Record<string, unknown>)
            .filter(([name]) => Object.hasOwn(fields, name)))));
        };
        return chain;
      },
    }),
  };
}
const attemptRow = (questionId: number, correct: "yes" | "no", minutesAgo: number) =>
  ({ id: questionId, questionId, correct, createdAt: new Date(Date.now() - minutesAgo * 60_000) });

const caller = () => quick10Router.createCaller({ user: null, studentEmail: "learner@example.com", req: {}, res: {} } as unknown as TrpcContext);

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getDb).mockResolvedValue(fakeDb(new Map<unknown, unknown[]>([[questions, bankRows], [questionAttempts, []]])) as never);
  vi.mocked(resolveAccessForRequest).mockResolvedValue(true);
  vi.mocked(practiceIdentity).mockResolvedValue({ owner: "owner-1", context: {} } as never);
  vi.mocked(resolveLearningIdentity).mockResolvedValue({ userId: null, studentEmail: "learner@example.com" } as never);
  vi.mocked(resolveAttemptAttribution).mockResolvedValue({} as never);
  vi.mocked(issuePracticeReceipt).mockResolvedValue("receipt-token");
  vi.mocked(resolvePrimaryStudyFocus).mockResolvedValue({ courseKey: "class1-water", examType: "class1-water", source: "attempts" } as never);
});

describe("quick10.start", () => {
  it("returns ten questions and never an answer key, explanation, steps or tip", async () => {
    const result = await caller().start({ courseKey: "class1-water" });
    expect(result.questions).toHaveLength(10);
    const text = JSON.stringify(result);
    expect(text).not.toMatch(/correctIndex|explanation|steps|tip|SECRET/i);
    for (const q of result.questions) expect(Object.keys(q).sort()).toEqual(["cognitiveLevel", "difficulty", "id", "isCalc", "module", "options", "question", "topic"]);
  });

  it("applies US scope inside the fixed shared preview and keeps Canadian delivery intact", async () => {
    const courseKey = "wpi-class2-water";
    const rows = bankRows.map(r => ({ ...r, bankKey: courseKey }));
    const fixed = buildPreviewSample(rows, FREE_TRIAL_LIMIT, "practice", 0);
    for (const q of fixed.slice(0, 7)) q.explanation = "Ontario regulations";
    vi.mocked(resolveAccessForRequest).mockResolvedValue(false);
    vi.mocked(getDb).mockResolvedValue(fakeDb(new Map<unknown, unknown[]>([[questions, rows], [questionAttempts, []]])) as never);
    const us = await caller().start({ courseKey, usPractice: true });
    expect(us.locked).toBe(true);
    expect(us.questions.map(q => q.id).sort()).toEqual(fixed.slice(7).map(r => r.questionNum).sort());
    expect(JSON.stringify(us)).not.toMatch(/correctIndex|explanation|SECRET/i);
    const ca = await caller().start({ courseKey });
    expect(ca.questions).toHaveLength(10);
    expect(ca.questions.every(q => fixed.some(r => r.questionNum === q.id))).toBe(true);
  });

  it("puts questions the learner has never attempted first", async () => {
    // Questions 1 to 50 have been answered correctly. Only 51 to 60 are new.
    const attempts = Array.from({ length: 50 }, (_, i) => attemptRow(i + 1, "yes", 100 + i));
    vi.mocked(getDb).mockResolvedValue(fakeDb(new Map<unknown, unknown[]>([[questions, bankRows], [questionAttempts, attempts]])) as never);
    const result = await caller().start({ courseKey: "class1-water" });
    expect(result.questions.map(q => q.id).sort((a, b) => a - b)).toEqual([51, 52, 53, 54, 55, 56, 57, 58, 59, 60]);
  });

  it("keeps a first-try session short rather than filling it with misses or repeats", async () => {
    const attempts = Array.from({ length: 57 }, (_, i) => attemptRow(i + 1, i % 2 ? "no" : "yes", i));
    vi.mocked(getDb).mockResolvedValue(fakeDb(new Map<unknown, unknown[]>([[questions, bankRows], [questionAttempts, attempts]])) as never);
    const result = await caller().start({ courseKey: "class1-water", firstAttemptsOnly: true });
    expect(result.questions.map(q => q.id).sort()).toEqual([58, 59, 60]);
    expect(JSON.stringify(result)).not.toMatch(/correctIndex|explanation|steps|tip|SECRET/i);
  });

  it("does not expand an exhausted first-try preview into the paid bank", async () => {
    vi.mocked(resolveAccessForRequest).mockResolvedValue(false);
    const initial = await caller().start({ courseKey: "class1-water", firstAttemptsOnly: true });
    expect(initial.locked).toBe(true);
    const attempts = Array.from({ length: 60 }, (_, i) => attemptRow(i + 1, "no", i));
    vi.mocked(getDb).mockResolvedValue(fakeDb(new Map<unknown, unknown[]>([[questions, bankRows], [questionAttempts, attempts]])) as never);
    expect((await caller().start({ courseKey: "class1-water", firstAttemptsOnly: true })).questions).toEqual([]);
    vi.mocked(resolveLearningIdentity).mockResolvedValue({ userId: null, studentEmail: null } as never);
    await expect(caller().start({ courseKey: "class1-water", firstAttemptsOnly: true })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("then adds the questions the learner got wrong most recently", async () => {
    // Only 57 to 60 are new. Of the rest, questions 1 and 2 were wrong long ago; 3 to 8 were wrong recently.
    const attempts = [
      ...Array.from({ length: 56 }, (_, i) => attemptRow(i + 1, "yes", 5000 + i)),
    ].map(a => (a.questionId <= 2 ? { ...a, correct: "no" as const, createdAt: new Date(Date.now() - 100_000 * 60_000) }
      : a.questionId <= 8 ? { ...a, correct: "no" as const, createdAt: new Date(Date.now() - a.questionId * 60_000) } : a));
    vi.mocked(getDb).mockResolvedValue(fakeDb(new Map<unknown, unknown[]>([[questions, bankRows], [questionAttempts, attempts]])) as never);
    const ids = (await caller().start({ courseKey: "class1-water" })).questions.map(q => q.id);
    expect(ids).toEqual(expect.arrayContaining([57, 58, 59, 60]));
    // Six slots remain: the six newest misses (3 to 8), not the two old ones.
    expect(ids).toEqual(expect.arrayContaining([3, 4, 5, 6, 7, 8]));
    expect(ids).not.toContain(1);
    expect(ids).not.toContain(2);
  });

  it("mixes modules in one session", async () => {
    const result = await caller().start({ courseKey: "class1-water" });
    expect(new Set(result.questions.map(q => q.module)).size).toBe(4);
  });

  it("gives a learner without the course only the free preview questions, and says it is locked", async () => {
    vi.mocked(resolveAccessForRequest).mockResolvedValue(false);
    const preview = buildPreviewSample(previewRowsForBank(bankRows, "class1-water"), FREE_TRIAL_LIMIT, "practice", 0);
    const allowed = new Set(preview.map(r => r.questionNum));
    const result = await caller().start({ courseKey: "class1-water" });
    expect(result.locked).toBe(true);
    expect(result.questions.length).toBeGreaterThan(0);
    expect(result.questions.length).toBeLessThanOrEqual(10);
    for (const q of result.questions) expect(allowed.has(q.id)).toBe(true);
    // The receipt is issued as a preview receipt (4th argument true).
    expect(issuePracticeReceipt).toHaveBeenCalledWith("class1-water", expect.any(Array), "owner-1", true, undefined);
  });

  it("a learner who owns the course gets a normal receipt for exactly the questions sent", async () => {
    const result = await caller().start({ courseKey: "class1-water" });
    expect(result.locked).toBe(false);
    expect(issuePracticeReceipt).toHaveBeenCalledWith("class1-water", result.questions.map(q => q.id), "owner-1", false, expect.anything());
    expect(result.attemptToken).toBe("receipt-token");
  });

  it("uses the course studied most recently when none is given", async () => {
    const result = await caller().start();
    expect(resolvePrimaryStudyFocus).toHaveBeenCalled();
    expect(result.courseKey).toBe("class1-water");
  });

  it("asks the learner to choose a course when there is none", async () => {
    vi.mocked(resolvePrimaryStudyFocus).mockResolvedValue({ courseKey: null, examType: null, source: "none" } as never);
    await expect(caller().start()).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("serves 309A like any other course", async () => {
    const result = await caller().start({ courseKey: "electrician-309a" });
    expect(result).toMatchObject({ courseKey: "electrician-309a", courseName: "Red Seal Construction Electrician" });
    expect(result.questions).toHaveLength(10);
    expect(JSON.stringify(result.questions)).not.toMatch(/correctIndex|explanation|SECRET/);
  });

  it("reads the learner's history only for the verified identity, never a typed email", async () => {
    await caller().start({ courseKey: "class1-water" });
    expect(resolveLearningIdentity).toHaveBeenCalledTimes(1);
  });
});

describe("quick10.courses", () => {
  const course = (courseKey: string) => ({ courseKey, displayName: `${courseKey} full`, shortName: courseKey });
  it("gives an anonymous visitor nothing", async () => {
    const anon = quick10Router.createCaller({ user: null, studentEmail: null, req: {}, res: {} } as unknown as TrpcContext);
    expect(await anon.courses()).toEqual({ courses: [], currentCourseKey: null, currentByTrade: {} });
    expect(getAccessibleCoursesForIdentity).not.toHaveBeenCalled();
  });
  it("lists the courses a learner can open and picks the one studied most recently", async () => {
    vi.mocked(getAccessibleCoursesForIdentity).mockResolvedValue([course("class1-water"), course("class2-water")] as never);
    vi.mocked(resolvePrimaryStudyFocus).mockResolvedValue({ courseKey: "class2-water", examType: "class2-water", source: "attempts" } as never);
    const result = await caller().courses();
    expect(result.courses.map(c => c.courseKey)).toEqual(["class1-water", "class2-water"]);
    expect(result.currentCourseKey).toBe("class2-water");
  });
  it("falls back to the first course the learner can open when the studied course is not one of them", async () => {
    vi.mocked(getAccessibleCoursesForIdentity).mockResolvedValue([course("class1-water")] as never);
    vi.mocked(resolvePrimaryStudyFocus).mockResolvedValue({ courseKey: null, examType: null, source: "none" } as never);
    expect((await caller().courses()).currentCourseKey).toBe("class1-water");
  });
  it("names where each trade opens for a learner with two, and nothing extra for a learner with one", async () => {
    const real = ["oit", "class1-water", "electrician-309a"].map(key => getCourseByKey(key)!);
    vi.mocked(resolvePrimaryStudyFocus).mockImplementation(async ({ unlockedExamTypes }) =>
      ({ courseKey: unlockedExamTypes.includes("class1-water") ? "class1-water" : unlockedExamTypes[0], examType: null, source: "recent_activity" }));
    vi.mocked(getAccessibleCoursesForIdentity).mockResolvedValue(real);
    expect((await caller().courses()).currentByTrade).toEqual({ water: "class1-water", electrician: "electrician-309a" });
    vi.mocked(getAccessibleCoursesForIdentity).mockResolvedValue(real.slice(0, 2));
    expect((await caller().courses()).currentByTrade).toEqual({});
  });
  it("lists 309A for a learner who has a pass", async () => {
    vi.mocked(getAccessibleCoursesForIdentity).mockResolvedValue([course("electrician-309a"), course("class1-water")] as never);
    vi.mocked(resolvePrimaryStudyFocus).mockResolvedValue({ courseKey: "electrician-309a", examType: "electrician-309a", source: "attempts" } as never);
    const result = await caller().courses();
    expect(result.courses.map(c => c.courseKey)).toEqual(["electrician-309a", "class1-water"]);
    expect(result.currentCourseKey).toBe("electrician-309a");
  });
});

describe("quick10.answer", () => {
  const payload = {
    courseKey: "class1-water", questionId: 5, selectedIndex: 1,
    sessionId: "11111111-1111-4111-8111-111111111111", attemptToken: "receipt-token",
  };
  const logAttempt = vi.fn();
  beforeEach(() => { logAttempt.mockReset(); vi.mocked(quizRouter.createCaller).mockReturnValue({ logAttempt } as never); });

  it.each(clarifications.map(({ bankKey, questionNum }, index) =>
    [bankKey, questionNum, index % 2 === 0] as const))("shows the reviewed %s #%i prompt and withholds the solution until saved", async (courseKey, questionId, paid) => {
    const { expected, set } = clarifications.find(c => c.bankKey === courseKey && c.questionNum === questionId)!;
    const row = { ...bankRows[0], bankKey: courseKey, questionNum: questionId, ...expected, options: JSON.stringify(expected.options) };
    vi.mocked(getDb).mockResolvedValue(fakeDb(new Map<unknown, unknown[]>([[questions, [row]], [questionAttempts, []]])) as never);
    vi.mocked(resolveAccessForRequest).mockResolvedValue(paid);
    const start = await caller().start({ courseKey });
    expect(start.locked).toBe(!paid);
    expect(start.questions).toHaveLength(1);
    expect(start.questions[0]).toMatchObject({ id: questionId, question: set.question ?? expected.question, options: expected.options });
    const delivered = JSON.stringify(start);
    expect(delivered).not.toMatch(/"(correctIndex|explanation|steps|tip)":|SECRET/);
    expect(delivered).not.toContain(set.explanation);
    expect(delivered).not.toContain(expected.explanation);
    const submission = { ...payload, courseKey, questionId, selectedIndex: expected.correctIndex, attemptToken: start.attemptToken };
    logAttempt.mockResolvedValueOnce({ success: false }).mockResolvedValue({ success: true, correct: true });
    expect(await caller().answer(submission)).toEqual({ saved: false });
    const answer = await caller().answer(submission);
    expect(answer).toMatchObject({ saved: true, correct: true, correctIndex: expected.correctIndex, explanation: set.explanation });
    expect(answer).not.toHaveProperty("question");
    expect(answer).not.toHaveProperty("options");
    expect(logAttempt).toHaveBeenLastCalledWith(expect.objectContaining({ bankKey: courseKey, questionId,
      attemptToken: start.attemptToken, selectedIndex: expected.correctIndex, quizMode: "quick10" }));
  });

  it.each([
    ["co-water-distribution", 175, "Exit immediately", "renewed authorization"],
    ["co-water-distribution", 245, "", "13 ft of vertical rise"],
    ["nd-water-distribution", 175, "immediate exit", "account for entrants"],
    ["ms-water-distribution", 7, "supervisor", "qualifying experience"],
    ["vt-water-distribution", 6, "July 1, 2029", "at least 500"],
  ] as const)("keeps %s #%d feedback behind the Quick 10 receipt", async (courseKey, questionId, correct, detail) => {
    const rows = JSON.parse(readFileSync("content/us-banks/" + courseKey + "/questions/bank-250.json", "utf8"));
    const source = rows[questionId - 1];
    const row = { ...source, options: JSON.stringify(source.options) };
    vi.mocked(getDb).mockResolvedValue(fakeDb(new Map<unknown, unknown[]>([[questions, [row]], [questionAttempts, []]])) as never);
    const start = await caller().start({ courseKey });
    expect(JSON.stringify(start)).not.toMatch(/correctIndex|correctAnswer|explanation/);
    expect(JSON.stringify(start)).not.toContain(detail);
    if (correct) expect(start.questions[0].options[source.correctIndex]).toContain(correct);
    logAttempt.mockResolvedValueOnce({ success: true, correct: true });
    const answer = await caller().answer({ ...payload, courseKey, questionId, selectedIndex: source.correctIndex });
    expect(JSON.stringify(answer)).toContain(detail);
  });

  it("checks the current choices on the private answer read", async () => {
    const { bankKey, questionNum, expected } = clarifications.find(c => c.bankKey === "oh-water-treatment" && c.questionNum === 4)!;
    const options = expected.options.map((value, index) => index === (expected.correctIndex + 1) % 4 ? "A new distractor" : value);
    const row = { ...expected, options: JSON.stringify(options) };
    vi.mocked(getDb).mockResolvedValue(fakeDb(new Map([[questions, [row]]])) as never);
    logAttempt.mockResolvedValue({ success: true, correct: false });
    const answer = await caller().answer({ ...payload, courseKey: bankKey, questionId: questionNum, selectedIndex: (expected.correctIndex + 1) % 4 });
    expect(answer).toMatchObject({ saved: true, correct: false, explanation: expected.explanation });
  });

  it("saves through the existing attempt log in quick10 mode, then reveals the answer", async () => {
    logAttempt.mockResolvedValue({ success: true, correct: false });
    vi.mocked(getDb).mockResolvedValue(fakeDb(new Map<unknown, unknown[]>([[questions, [bankRows[4]]]])) as never);
    const result = await caller().answer(payload);
    expect(logAttempt).toHaveBeenCalledWith(expect.objectContaining({
      examType: "class1-water", bankKey: "class1-water", questionId: 5, selectedIndex: 1, quizMode: "quick10", attemptToken: "receipt-token",
    }));
    expect(result).toMatchObject({ saved: true, correct: false, correctIndex: 2, explanation: "SECRET-EXPLANATION-5", tip: "SECRET-TIP" });
  });

  it("reveals nothing when the attempt was not saved (no receipt, no access or a problem)", async () => {
    logAttempt.mockResolvedValue({ success: false });
    const result = await caller().answer(payload);
    expect(result).toEqual({ saved: false });
    expect(JSON.stringify(result)).not.toMatch(/correctIndex|explanation|SECRET/);
  });

  it("reveals nothing when the attempt log returns nothing", async () => {
    logAttempt.mockResolvedValue(undefined);
    expect(await caller().answer(payload)).toEqual({ saved: false });
  });

  it("saves a 309A answer through the one attempt store before revealing anything", async () => {
    await caller().answer({ ...payload, courseKey: "electrician-309a" });
    expect(logAttempt).toHaveBeenCalledWith(expect.objectContaining({ bankKey: "electrician-309a", quizMode: "quick10" }));
  });

  it("rejects an out-of-range answer or a malformed session id", async () => {
    await expect(caller().answer({ ...payload, selectedIndex: 4 })).rejects.toThrow();
    await expect(caller().answer({ ...payload, sessionId: "not-a-uuid" })).rejects.toThrow();
  });
});

describe("Quick 10 resumption", () => {
  const input = {
    courseKey: "class1-water",
    resume: {
      locked: false, sessionId: "11111111-1111-4111-8111-111111111111",
      questionIds: [8, 5, 4, 1, 7, 9, 2, 3, 10, 6],
    },
  };
  const saved = [attemptRow(8, "yes", 2), attemptRow(5, "no", 1)];
  function history(attempts = saved, round = saved) {
    vi.mocked(getDb).mockResolvedValue(fakeDb(
      new Map<unknown, unknown[]>([[questions, bankRows], [questionAttempts, attempts]]), round,
    ) as never);
  }
  it.each([false, true])("issues a new receipt for only the unanswered suffix (first-try = %s)", async firstAttemptsOnly => {
    history();
    const result = await caller().start({ ...input, firstAttemptsOnly });
    expect(result.progress).toEqual({ answered: 2, correct: 1 });
    expect(result.questions.map(q => q.id)).toEqual(input.resume.questionIds.slice(2));
    expect(issuePracticeReceipt).toHaveBeenCalledWith("class1-water", input.resume.questionIds.slice(2), "owner-1", false, expect.anything());
    expect(JSON.stringify(result)).not.toMatch(/SECRET|correctIndex|explanation|selectedIndex/);
    expect(quizRouter.createCaller).not.toHaveBeenCalled();
  });
  it("rejects a stale first-try order when another session has answered the next item", async () => {
    history([...saved, attemptRow(4, "no", 0)]);
    const result = await caller().start({ ...input, firstAttemptsOnly: true });
    expect(result.progress).toBeNull();
    expect(result.questions.every(q => ![4, 5, 8].includes(q.id))).toBe(true);
  });
  it("falls back to the preview after an entitlement change", async () => {
    history();
    vi.mocked(resolveAccessForRequest).mockResolvedValue(false);
    const result = await caller().start(input);
    const preview = buildPreviewSample(previewRowsForBank(bankRows, "class1-water"), FREE_TRIAL_LIMIT, "practice", 0);
    expect(result.progress).toBeNull();
    expect(result.locked).toBe(true);
    expect(result.questions.every(q => preview.some(row => row.questionNum === q.id))).toBe(true);
  });
  it("requires a verified account and a matching prefix of saved answers", async () => {
    history(saved, []);
    expect((await caller().start(input)).progress).toBeNull();
    history(saved, [...saved].reverse());
    expect((await caller().start(input)).progress).toBeNull();
    history();
    vi.mocked(resolveLearningIdentity).mockResolvedValue({ userId: null, studentEmail: null } as never);
    expect((await caller().start(input)).progress).toBeNull();
  });
  it.each([[8, 5, 8], [8, 5, 999999]])("ignores an invalid saved order %j", async (...questionIds) => {
    history();
    const result = await caller().start({ ...input, resume: { ...input.resume, questionIds } });
    expect(result.progress).toBeNull();
    expect(result.questions).toHaveLength(10);
    expect(result.questions.every(q => q.id <= bankRows.length)).toBe(true);
  });
});

import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { appRouter } from "./routers";
import { getDb } from "./db";
import { questions } from "../drizzle/schema";
import { verifyMockSession, mockOwner, scoredMockQuestionNums, issuedMockQuestions } from "./mockExamSession";
import { ENV } from "./_core/env";
import { WPI_CLASS4_BANK, WPI_CLASS4_BLUEPRINT, WPI_COLLECTION_BANK, WPI_COLLECTION_BLUEPRINT } from "./mockBlueprint";
vi.mock("./db", async importOriginal => ({ ...await importOriginal<typeof import("./db")>(), getDb: vi.fn() }));
vi.mock("./_core/learningIdentity", () => ({ resolveLearningIdentity: vi.fn(async () => ({ userId: null, studentEmail: "mock@example.test" })) }));
vi.mock("./_core/accessService", async importOriginal => ({ ...await importOriginal<typeof import("./_core/accessService")>(), resolveAccessForRequest: vi.fn(async () => true) }));
// Blueprint fixtures contain no entitlement records. Real attribution is covered
// by the isolated SQL/router regression suite, not these question-selection mocks.
vi.mock("./teams/attemptAttribution", () => ({ resolveAttemptAttribution: vi.fn().mockResolvedValue({ orgId: null, organizationMemberId: null, flexLicenceId: null }), validateIssuedAttribution: vi.fn() }));
let rows: any[], version: number;
const caller = appRouter.createCaller({ user: null, studentEmail: "mock@example.test", req: { headers: {}, cookies: {} }, res: {} } as any);
beforeEach(() => {
  ENV.cookieSecret = "test-only-blueprint-secret"; version = 2025;
  let id = 0;
  rows = WPI_CLASS4_BLUEPRINT.flatMap(area => ["recall", "application"].flatMap(cognitiveLevel => ["yes", "no"].flatMap(isCalc =>
    Array.from({ length: 50 }, () => ({ id: ++id, questionNum: id, bankKey: WPI_CLASS4_BANK,
      module: area.module === WPI_CLASS4_BLUEPRINT[1].module ? "Treatment Process" : area.module, cognitiveLevel, isCalc,
      question: `Fixture ${id}`, options: '["A","B","C","D"]', correctIndex: 0, explanation: `Rationale ${id}` })))));
  vi.mocked(getDb).mockResolvedValue({ select: () => {
    let result: unknown[] = [];
    const chain: any = {
      from(table: unknown) { result = table === questions ? rows : [{ bankKey: WPI_CLASS4_BANK, modules: "[]", moduleTargets: "{}", blueprintVersion: version }]; return chain; },
      where() { return chain; }, limit() { return Promise.resolve(result); },
      then(resolve: any, reject: any) { return Promise.resolve(result).then(resolve, reject); },
    };
    return chain;
  } } as any);
});
describe("issued Class IV mock blueprint wiring", () => {
  it("issues a signed full exam with the exact joint quotas and no answer disclosure", async () => {
    const issued = await caller.exam.startMock({ courseKey: WPI_CLASS4_BANK });
    expect(issued.questions).toHaveLength(110); expect(issued.token).toBeTruthy();
    const scored = new Set(scoredMockQuestionNums(verifyMockSession(issued.token, mockOwner({ userId: null, studentEmail: "mock@example.test" }))));
    const selected = issued.questions.filter(q => scored.has(q.id)).map(q => rows.find(row => row.questionNum === q.id));
    expect(selected).toHaveLength(100);
    expect(selected.filter(q => q.isCalc === "yes")).toHaveLength(16);
    expect(selected.filter(q => q.cognitiveLevel === "recall")).toHaveLength(25);
    expect(selected.filter(q => [WPI_CLASS4_BLUEPRINT[1].module, "Treatment Process"].includes(q.module))).toHaveLength(42);
    for (const q of issued.questions) { expect(q).not.toHaveProperty("correctIndex"); expect(q).not.toHaveProperty("explanation"); }
    expect(JSON.stringify(issued)).not.toContain("correctIndex");
    expect(JSON.stringify(issued)).not.toContain("Rationale ");
  });
  it("rejects an activated profile with missing classifications instead of silently issuing an unbalanced exam", async () => {
    rows = rows.map(q => ({ ...q, cognitiveLevel: null }));
    await expect(caller.exam.startMock({ courseKey: WPI_CLASS4_BANK })).rejects.toThrow("balanced mock exam");
  });
  it("keeps the current learner journey available until the verified profile is activated", async () => {
    version = 1; rows = rows.map(q => ({ ...q, cognitiveLevel: null }));
    expect((await caller.exam.startMock({ courseKey: WPI_CLASS4_BANK })).questions).toHaveLength(110);
  });
});

describe("issued Collection mock blueprint wiring", () => {
  function collectionRows() {
    let id = 0;
    rows = WPI_COLLECTION_BLUEPRINT.flatMap(area => ["recall", "application"].flatMap(cognitiveLevel => ["yes", "no"].flatMap(isCalc =>
      Array.from({ length: 30 }, () => ({ id: ++id, questionNum: id, bankKey: WPI_COLLECTION_BANK,
        module: area.module, cognitiveLevel, isCalc, question: `Collection fixture ${id}`,
        options: '["A","B","C","D"]', correctIndex: 0, explanation: "Fixture" })))));
  }
  it("uses the canonical bank behind the public Collection course key", async () => {
    collectionRows();
    const issued = await caller.exam.startMock({ courseKey: "wpi-class4-water-coll" });
    expect(issued.questions).toHaveLength(100);
    expect(issued.token).toBeTruthy();
    const selected = issued.questions.map(q => rows.find(row => row.questionNum === q.id));
    expect(selected.filter(q => q.isCalc === "yes")).toHaveLength(16);
    expect(selected.filter(q => q.cognitiveLevel === "recall")).toHaveLength(20);
    for (const area of WPI_COLLECTION_BLUEPRINT) {
      expect(selected.filter(q => q.module === area.module)).toHaveLength(area.total);
    }
    for (const q of issued.questions) {
      expect(q).not.toHaveProperty("correctIndex");
      expect(q).not.toHaveProperty("explanation");
    }
  });
  it("refuses an activated Collection profile with incomplete classification", async () => {
    collectionRows(); rows = rows.map(q => ({ ...q, cognitiveLevel: null }));
    await expect(caller.exam.startMock({ courseKey: "wpi-class4-water-coll" })).rejects.toThrow("balanced mock exam");
  });
  it("preserves the existing Collection journey before metadata activation", async () => {
    collectionRows(); version = 1; rows = rows.map(q => ({ ...q, cognitiveLevel: null }));
    expect((await caller.exam.startMock({ courseKey: "wpi-class4-water-coll" })).questions).toHaveLength(100);
  });
});

describe("US WPI practice on shared banks", () => {
  afterEach(() => { vi.useRealTimers(); });
  it("uses the regional topic counts and keeps the ten unscored questions separate", async () => {
    version = 2;
    const issued = await caller.exam.startMock({ courseKey: WPI_CLASS4_BANK, studyState: "AZ" });
    const scored = new Set(scoredMockQuestionNums(verifyMockSession(issued.token, mockOwner({ userId: null, studentEmail: "mock@example.test" }))));
    expect(issued.questions).toHaveLength(110);
    expect(issued.generalPractice).toBeUndefined();
    const selected = issued.questions.filter(q => scored.has(q.id));
    expect(selected.filter(q => q.module === "Laboratory Analysis")).toHaveLength(15);
    expect(selected.every(q => !("correctIndex" in q))).toBe(true);
  });

  it.each(["GA", "NV"] as const)("keeps strict Class IV and identifies the different outline in %s", async studyState => {
    const input = { courseKey: WPI_CLASS4_BANK, studyState };
    const strict = await caller.exam.startMock(input);
    expect(strict.uses2025Blueprint).toBe(true);
    expect(strict.generalPractice).toBeUndefined();
    version = 2;
    const regional = await caller.exam.startMock(input);
    expect(regional.uses2025Blueprint).toBeUndefined();
    const scored = new Set(scoredMockQuestionNums(verifyMockSession(regional.token, mockOwner({ userId: null, studentEmail: "mock@example.test" }))));
    expect(regional.questions.filter(q => scored.has(q.id) && q.module === "Laboratory Analysis")).toHaveLength(20);
  });

  it("checks the filtered Missouri Treatment IV pool before selecting the 100 scored and ten pretests", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-01-01T00:00:00-06:00"));
    const input = { courseKey: WPI_CLASS4_BANK, studyState: "MO" as const };
    rows.push(...Array.from({ length: 20 }, (_, i) => ({ ...rows[0], questionNum: 2000 + i, module: "Additional practice" })));
    const issued = await caller.exam.startMock(input);
    expect(issued.questions).toHaveLength(110);
    expect(issued.questions.every(q => q.module !== "Additional practice")).toBe(true);
    const verified = verifyMockSession(issued.token, mockOwner({ userId: null, studentEmail: "mock@example.test" }));
    expect(verified.pretestState).toBe("MO");
    expect(scoredMockQuestionNums(verified)).toHaveLength(100);
    rows = rows.filter(q => q.module !== "Laboratory Analysis");
    await expect(caller.exam.startMock(input)).rejects.toThrow("too few questions");
  });

  it("flags a general practice draw and never downgrades an active strict profile", async () => {
    version = 2;
    rows = rows.filter(q => q.module !== "Laboratory Analysis");
    const input = { courseKey: WPI_CLASS4_BANK, studyState: "AK" as const };
    expect((await caller.exam.startMock(input)).generalPractice).toBe(true);
    expect((await caller.exam.startMock({ courseKey: WPI_CLASS4_BANK })).generalPractice).toBeUndefined();
    version = 2025;
    await expect(caller.exam.startMock(input)).rejects.toThrow("balanced mock exam");
  });
});

describe("reviewed Class IV Collection expansion items", () => {
  const courseKey = "wpi-class4-water-coll";
  const owner = () => mockOwner({ userId: null, studentEmail: "mock@example.test" });
  beforeEach(() => {
    rows = ["exam-bank-expansion", "exam-bank-gap-1000"].flatMap(folder =>
      JSON.parse(readFileSync(new URL(`../content/${folder}/wpi-class4-water-coll/additions.json`, import.meta.url), "utf8"))
    ).map(q => ({ ...q, id: q.questionNum + 30000, bankKey: WPI_COLLECTION_BANK, options: JSON.stringify(q.options) }));
  });

  it.each([
    [undefined, undefined, 100], ["AK", undefined, 100], ["OR", undefined, 110],
    ["AK", true, 110], ["SC", true, 110], ["AZ", undefined, 110],
  ] as const)("signs the correct strict form for %s with extended practice %s", async (studyState, extendedPractice, count) => {
    const issued = await caller.exam.startMock({ courseKey, studyState, extendedPractice });
    const session = verifyMockSession(issued.token, owner());
    const scored = new Set(scoredMockQuestionNums(session));
    expect(issued.questions).toHaveLength(count);
    expect(scored.size).toEqual(100);
    expect(new Set(issued.questions.map(q => q.id)).size).toBe(count);
    const snapshot = issuedMockQuestions(session)!;
    expect(snapshot.every(q => WPI_COLLECTION_BLUEPRINT.some(a => a.module === q.module))).toBe(true);
    const byId = new Map(rows.map(row => [row.questionNum, row]));
    for (const area of WPI_COLLECTION_BLUEPRINT) {
      const group = snapshot.filter(q => scored.has(q.questionNum) && q.module === area.module);
      expect(group).toHaveLength(area.total);
      expect(group.filter(q => q.isCalc)).toHaveLength(area.calculations);
      expect(group.filter(q => byId.get(q.questionNum).cognitiveLevel === "recall")).toHaveLength(area.recall);
    }
    expect(issued.questions.every(q => !("correctIndex" in q) && !("steps" in q))).toBe(true);
  });

  it("keeps the unsupported Missouri Collection route closed", async () => {
    await expect(caller.exam.startMock({ courseKey, studyState: "MO" })).rejects.toThrow("Missouri grade is unavailable");
  });

  it("keeps an existing signed practice snapshot intact and blocks changed strict items", async () => {
    version = 2;
    const issued = await caller.exam.startMock({ courseKey });
    const old = issuedMockQuestions(verifyMockSession(issued.token, owner()))!;
    expect(old.every(q => rows.some(r => q.questionNum === r.questionNum && q.module === r.module))).toBe(true);
    version = 2025;
    rows = rows.map(q => q.isCalc === "yes" ? { ...q, explanation: "Edited after review" } : q);
    await expect(caller.exam.startMock({ courseKey })).rejects.toThrow("balanced mock exam");
    expect(issuedMockQuestions(verifyMockSession(issued.token, owner()))).toEqual(old);
  });
});

import { texasCourses, texasReserved } from "../shared/texasPractice";
import type { SQL } from "drizzle-orm";
import { readFileSync } from "node:fs";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  examResults, questionAttempts, questionBankMeta, questions,
  type InsertExamResult, type InsertQuestionAttempt,
} from "../drizzle/schema";
import { resolveAccessForRequest } from "./_core/accessService";
import type { TrpcContext } from "./_core/context";
import { ENV } from "./_core/env";
import { issueSubscriptionToken } from "./_core/subscriptionToken";
import { trackEvent } from "./analytics";
import { getDb } from "./db";
import { isCurrentIndianaSupplement } from "./indianaMockSupplement";
import { mockBlueprintForBank } from "./mockBlueprint";
import * as handoff from "./mockHandoff";
import * as session from "./mockExamSession";
import {
  mockOwner, mockSpecification, scoredMockQuestionNums, verifyMockReviewContext, verifyMockSession,
} from "./mockExamSession";
import { appRouter } from "./routers";
import { extendedStateFor, extendedStates } from "../shared/extendedMock";

vi.mock("./db", () => ({ getDb: vi.fn() }));
vi.mock("./_core/accessService", async original => ({
  ...await original<typeof import("./_core/accessService")>(), resolveAccessForRequest: vi.fn(),
}));
vi.mock("./teams/attemptAttribution", async original => {
  const actual = await original<typeof import("./teams/attemptAttribution")>();
  return { ...actual, resolveAttemptAttribution: async () => ({ ...actual.PERSONAL_ATTRIBUTION }) };
});
vi.mock("./analytics", () => ({ trackEvent: vi.fn(async () => undefined) }));
vi.mock("./assessmentActivity", async original => ({
  ...await original<typeof import("./assessmentActivity")>(), issueAssessmentActivity: async () => ({ tracking: false }),
}));

const studentEmail = "operator@example.test";
const context = { user: null, studentEmail, req: { headers: {}, cookies: {} }, res: {} } as unknown as TrpcContext;
const oldSecret = ENV.cookieSecret;
beforeEach(() => {
  vi.clearAllMocks();
  ENV.cookieSecret = "synthetic-regional-mock-test-only";
  vi.mocked(resolveAccessForRequest).mockResolvedValue(true);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  ENV.cookieSecret = oldSecret;
});

// Independent scored quotas for shared WPI classes. The Utah banks use
// synthetic weights to exercise the metadata draw.
const treatment = ["Equipment Evaluation, Maintenance & Operation", "Treatment Process Evaluation & Adjustment",
  "Laboratory Analysis", "Security, Safety & Administrative Procedures"];
const collection = ["Equipment Operation, Evaluation & Maintenance", "Collection System O&M & Restoration",
  "Lift Station Operation & Maintenance", "Collection System Monitoring, Evaluation & Adjustment",
  "Security, Safety & Administrative Procedures"];
type State = "OR" | "NV" | "UT" | "AZ" | "MO" | "OH";
const switchTime = Date.parse("2027-01-01T00:00:00-06:00");
function atMissouriTime(offset = 0) {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(switchTime + offset);
}
const treatmentWater = ["Treatment Process", "Laboratory Analysis", "Equipment O&M", "Source Water", "Safety & Admin"];
const distributionWater = ["Distribution System Components", "Equipment Installation, O&M & Repair",
  "Water Quality Monitoring & Lab", "Security, Safety, Admin & Public Interactions"];
const wpiWaterModules = (key: string) => key.endsWith("-dist") ? distributionWater : treatmentWater;
const waterWeights = [37, 29, 21, 13];
const editions: [State, string, number[]][] = [
  ["OR", "wpi-class1-wastewater", [39,38,10,13]],
  ["OR", "wpi-class2-wastewater", [37,40,10,13]],
  ["OR", "wpi-class3-wastewater", [30,40,15,15]],
  ["OR", "wpi-class1-water-coll", [27,27,18,14,14]],
  ["OR", "wpi-class2-water-coll", [25,25,18,16,16]],
  ["OR", "wpi-class3-water-coll", [23,24,18,18,17]],
  ["OR", "wpi-class4-water-coll", [23,23,16,20,18]],
  ["NV", "wpi-class2-wastewater", [45,30,15,10]],
  ["NV", "wpi-class3-wastewater", [45,30,15,10]],
  ["NV", "wpi-class1-water-coll", [28,20,18,18,16]],
  ["NV", "wpi-class2-water-coll", [23,23,15,15,24]],
  ["NV", "wpi-class3-water-coll", [25,25,15,15,20]],
  ["NV", "wpi-class4-water-coll", [25,25,15,15,20]],
  ["UT", "ut-wastewater-treatment", [55,45]],
  ["UT", "ut-wastewater-collection", [45,55]],
  ["AZ", "us-class1-water", [31,16,26,15,12]],
  ["AZ", "wpi-class2-water", [32,16,24,15,13]],
  ["AZ", "wpi-class3-water", [33,16,23,15,13]],
  ["AZ", "wpi-class4-water", [35,17,20,14,14]],
  ["AZ", "us-class1-water-dist", [35,30,15,20]],
  ["AZ", "wpi-class2-water-dist", [32,28,20,20]],
  ["AZ", "wpi-class3-water-dist", [23,25,25,27]],
  ["AZ", "wpi-class4-water-dist", [23,21,30,26]],
  ["AZ", "wpi-class1-wastewater", [39,38,10,13]],
  ["AZ", "wpi-class2-wastewater", [37,40,10,13]],
  ["AZ", "wpi-class3-wastewater", [30,40,15,15]],
  ["AZ", "wpi-class4-wastewater", [28,42,15,15]],
  ["AZ", "wpi-class1-water-coll", [27,27,18,14,14]],
  ["AZ", "wpi-class2-water-coll", [25,25,18,16,16]],
  ["AZ", "wpi-class3-water-coll", [23,24,18,18,17]],
  ["AZ", "wpi-class4-water-coll", [23,23,16,20,18]],
  // Ohio shared routes cover supply I–III and distribution I–II.
  ["OH", "us-class1-water", [31,16,26,15,12]],
  ["OH", "us-class1-water-dist", [35,30,15,20]],
  ["OH", "wpi-class2-water", [32,16,24,15,13]],
  ["OH", "wpi-class3-water", [33,16,23,15,13]],
  ["OH", "wpi-class2-water-dist", [32,28,20,20]],
  // Missouri DNR links the 2025 outlines. Distribution System 1 starts at II.
  ["MO", "us-class1-water", [31,16,26,15,12]],
  ["MO", "wpi-class2-water", [32,16,24,15,13]],
  ["MO", "wpi-class3-water", [33,16,23,15,13]],
  ["MO", "wpi-class4-water", [35,17,20,14,14]],
  ["MO", "wpi-class2-water-dist", [32,28,20,20]],
  ["MO", "wpi-class3-water-dist", [23,25,25,27]],
  ["MO", "wpi-class4-water-dist", [23,21,30,26]],
  ["MO", "wpi-class1-wastewater", [39,38,10,13]],
  ["MO", "wpi-class2-wastewater", [37,40,10,13]],
  ["MO", "wpi-class3-wastewater", [30,40,15,15]],
  ["MO", "wpi-class4-wastewater", [28,42,15,15]],
];
const drinkingWater = (courseKey: string) => /-water(-dist)?$/.test(courseKey);

function fixture(courseKey: string, targets?: number[], blueprintVersion = 1, labels?: string[]) {
  // Collection has a different canonical course and question-bank key.
  const bankKey = courseKey.replace("-water-coll", "-wastewater-coll");
  const modules = mockBlueprintForBank(bankKey, blueprintVersion)?.map(area => area.module) ?? labels
    ?? (courseKey.startsWith("ut-") ? ["Local operations", "Field checks"]
      : drinkingWater(courseKey) ? ["Water operations", "Equipment", "Water quality", "Safety"]
      : courseKey.endsWith("-water-coll") ? collection : treatment);
  const rows = modules.flatMap((module, area) => Array.from({ length: 60 }, (_, i) => {
    const questionNum = 1000 + area * 60 + i;
    return {
      questionNum, bankKey, module, topic: "Private topic", difficulty: "medium",
      question: "Synthetic prompt " + questionNum, options: JSON.stringify(["Alpha", "Beta", "Gamma", "Delta"]),
      correctIndex: questionNum % 4, explanation: "Private explanation " + questionNum,
      cognitiveLevel: i < 16 ? "recall" : "application", isCalc: i >= 16 && i < 26 ? "yes" : "no",
    };
  }));
  // Short municipal forms require real, reviewed item identities, not just
  // a module name. Model the DB's serialized options from the local release.
  const dedicatedCalifornia = /^ca-wastewater-treatment-(i|iv|v)$/.test(courseKey);
  if (dedicatedCalifornia || ["fl-wastewater-treatment", "in-wastewater-treatment", "mi-wastewater-treatment", "nc-water-treatment",
    "ca-wastewater-treatment", "nm-water-treatment", "ok-water-distribution", "ok-wastewater-collection",
    "oh-water-treatment", "oh-water-distribution", "oh-wastewater-treatment", "oh-wastewater-collection",
    "il-wastewater-treatment", "de-water-distribution", "de-water-treatment", "de-wastewater-treatment", "ms-wastewater-collection"].includes(courseKey)) {
    const source: Array<Omit<(typeof rows)[number], "options"> & { options: string[] }> = JSON.parse(
      readFileSync(`content/us-banks/${courseKey}/questions/bank-${dedicatedCalifornia ? 500 : 250}.json`, "utf8"));
    rows.splice(0, rows.length, ...source.map(row => ({ ...row, bankKey, options: JSON.stringify(row.options) })));
  }
  const meta = {
    bankKey, modules: JSON.stringify(modules), blueprintVersion,
    moduleTargets: targets ? JSON.stringify(Object.fromEntries(modules.map((m, i) => [m, targets[i]]))) : null,
  };
  const results: InsertExamResult[] = [];
  const attempts: InsertQuestionAttempt[] = [];
  const dialect = new MySqlDialect();
  const tx = {
    insert: (table: unknown) => ({
      values: async (values: InsertExamResult | InsertQuestionAttempt[]) => {
        if (table === examResults && !Array.isArray(values)) results.push(values);
        else if (table === questionAttempts && Array.isArray(values)) attempts.push(...values);
        else throw new Error("Unexpected write during mock submission");
      },
    }),
  };
  const db = {
    select: () => ({ from: (table: unknown) => ({
      where: (condition: SQL) => {
        const [key] = dialect.sqlToQuery(condition).params;
        if (table === examResults) return { limit: async () => results.filter(r => r.sessionId === key) };
        expect(key).toBe(bankKey);
        if (table === questions) return rows;
        if (table === questionBankMeta) return { limit: async () => [meta] };
        throw new Error("Unexpected read during mock exam");
      },
    }) }),
    transaction: (work: (connection: typeof tx) => Promise<void>) => work(tx),
  };
  vi.mocked(getDb).mockResolvedValue(db as unknown as NonNullable<Awaited<ReturnType<typeof getDb>>>);
  return { bankKey, rows, modules, results, attempts, exam: appRouter.createCaller(context).exam };
}

function checkScoredBlueprint(bankKey: string, version: number, draw: ReturnType<typeof fixture>["rows"]) {
  for (const area of mockBlueprintForBank(bankKey, version)!) {
    const group = draw.filter(q => q.module === area.module);
    expect(group).toHaveLength(area.total);
    expect(group.filter(q => q.cognitiveLevel === "recall")).toHaveLength(area.recall);
    expect(group.filter(q => q.isCalc === "yes")).toHaveLength(area.calculations);
  }
}

describe("regional water and wastewater mock issuance and submission", () => {
  const longerForms = extendedStates.flatMap(studyState =>
    [...new Set(editions.map(([, key]) => key))].filter(key => extendedStateFor(key, studyState))
      .map(courseKey => ({ studyState, courseKey })));

  it.each([
    ["co-water-distribution", "Exit immediately"],
    ["nd-water-distribution", "immediate exit"],
  ])("scores a revised %s choice from the issued copy even after a later edit", async (courseKey, expected) => {
    const { exam, rows } = fixture(courseKey);
    // Use exactly one form so the alarm scenario is always selected.
    const original = JSON.parse(readFileSync("content/us-banks/" + courseKey + "/questions/bank-250.json", "utf8"));
    rows.splice(0, rows.length, ...original.slice(100, 200).map((row: typeof original[number]) =>
      ({ ...row, options: JSON.stringify(row.options) })));
    const active = await exam.startMock({ courseKey });
    const owner = mockOwner({ userId: null, studentEmail });
    const signed = session.issuedMockQuestions(verifyMockSession(active.token, owner))!;
    const alarm = signed.find(q => q.questionNum === 175)!;
    expect(alarm.options[alarm.correctIndex]).toContain(expected);
    expect(active.questions.find(q => q.id === 175)?.options).toEqual(alarm.options);
    expect(JSON.stringify(active.questions)).not.toMatch(/correctIndex|explanation|renewed authorization/);
    const later = rows.find(q => q.questionNum === 175)!;
    later.explanation = "Later correction";
    const next = await exam.startMock({ courseKey });
    const updated = session.issuedMockQuestions(verifyMockSession(next.token, owner))!;
    expect(updated.find(q => q.questionNum === 175)?.explanation).toBe(later.explanation);
    const result = await exam.submitMock({
      examType: active.examType, bankKey: courseKey, sessionToken: active.token, sessionId: active.sessionId,
      answers: signed.map(q => ({ questionNum: q.questionNum, selectedIndex: q.correctIndex })),
    });
    expect(result.score).toBe(100);
    expect(result.review.find(q => q.questionNum === 175)?.explanation).toBe(alarm.explanation);
  });

  it("keeps the variable-length practice option on its reviewed courses", async () => {
    expect(longerForms).toHaveLength(73);
    const { exam } = fixture("wpi-class2-water");
    for (const studyState of ["MO", "AZ", "SC", undefined] as const) {
      await expect(exam.startMock({ courseKey: "wpi-class2-water", studyState, extendedPractice: true }))
        .rejects.toMatchObject({ code: "BAD_REQUEST" });
    }
  });

  it("discloses a general draw if a full topic mix leaves no eligible hidden trials", async () => {
    const courseKey = "wpi-class2-water-dist";
    const targets = [32, 28, 20, 20];
    const { exam, rows } = fixture(courseKey, targets, 1, distributionWater);
    const retained = rows.filter((q, i) => i % 60 < targets[distributionWater.indexOf(q.module)]);
    const extra = rows.slice(-10).map(q => ({ ...q, module: "Unmapped" }));
    rows.splice(0, rows.length, ...retained, ...extra);
    const standard = await exam.startMock({ courseKey, studyState: "CT" });
    expect(standard.generalPractice).toBeUndefined();
    expect(standard.questions.every(q => q.module !== "Unmapped")).toBe(true);
    const longer = await exam.startMock({ courseKey, studyState: "CT", extendedPractice: true });
    expect(longer.generalPractice).toBe(true);
    expect(longer.questions).toHaveLength(110);
    expect(new Set(longer.questions.map(q => q.id)).size).toBe(110);
    expect(longer.questions.every(q => !("scored" in q || "correctIndex" in q))).toBe(true);
  });

  it.each(longerForms.filter(({ studyState }) => ["CT", "GA", "MT"].includes(studyState)))(
    "binds the $studyState / $courseKey transfer to the state, length, owner and deadline",
    async ({ courseKey, studyState }) => {
      const labels = drinkingWater(courseKey) ? wpiWaterModules(courseKey) : undefined;
      const { exam } = fixture(courseKey, undefined, 2025, labels);
      vi.spyOn(handoff, "canTransferMock").mockResolvedValue(true);
      const owner = mockOwner({ userId: null, studentEmail });
      for (const extended of [false, true]) {
        const draft = await exam.startMock({ courseKey, studyState, extendedPractice: extended ? true : undefined });
        expect(draft.generalPractice).toBeUndefined();
        const progress = { currentIdx: 2, flagged: [2], selected: draft.questions.map((_, i) => i === 2 ? 0 : null) };
        const form = handoff.transferForm(courseKey, studyState, undefined, extended);
        const resume = (key: string) => handoff.unpackTransfer(owner, key, draft.token, progress);
        const resumed = resume(form);
        expect(resumed.deadline).toBe(draft.deadline);
        expect(resumed.questions).toEqual(draft.questions);
        expect(resumed.progress).toEqual(progress);
        expect(() => resume(handoff.transferForm(courseKey, studyState, undefined, !extended))).toThrow();
        expect(() => resume(handoff.transferForm(courseKey, "AK", undefined, extended))).toThrow();
        expect(() => handoff.unpackTransfer("other", form, draft.token, progress)).toThrow();
        expect(() => handoff.unpackTransfer(owner, form, draft.token, progress, draft.deadline)).toThrow();
      }
    });

  it.each(longerForms)("preserves the 100-item $studyState $courseKey default and signs a separate 110",
    async ({ courseKey, studyState }) => {
      const { exam, results, attempts } = fixture(courseKey, undefined, 2025);
      const owner = mockOwner({ userId: null, studentEmail });
      const standard = await exam.startMock({ courseKey, studyState });
      expect(standard.questions).toHaveLength(100);
      const active = await exam.startMock({ courseKey, studyState, extendedPractice: true });
      const manifest = verifyMockSession(active.token, owner);
      expect(manifest.extendedState).toBe(studyState);
      expect(new Set(manifest.questionNums).size).toBe(110);
      expect(active.questions.every(q => !("scored" in q || "correctIndex" in q))).toBe(true);
      const scored = new Set(scoredMockQuestionNums(manifest));
      expect(scored.size).toBe(100);
      let answered = 0;
      const answers = session.issuedMockQuestions(manifest)!.map(({ questionNum, correctIndex }) => ({
        questionNum, selectedIndex: !scored.has(questionNum) || answered++ < 69 ? correctIndex : null,
      }));
      const result = await exam.submitMock({ sessionId: active.sessionId, sessionToken: active.token,
        bankKey: courseKey, examType: active.examType, answers });
      expect(result).toMatchObject({ score: 69, total: 100, passed: false, persisted: true });
      expect(result.review.filter(q => !q.scored)).toHaveLength(10);
      expect(attempts).toHaveLength(100);
      expect(results).toHaveLength(1);
      expect(scoredMockQuestionNums(verifyMockSession(standard.token, owner))).toHaveLength(100);
    });

  it.each(texasCourses)("signs and scores exact response sets only for %s", async courseKey => {
    const { exam } = fixture(courseKey);
    const active = await exam.startMock({ courseKey, municipalGrade: "TX-MIX" });
    const owner = mockOwner({ userId: null, studentEmail });
    const manifest = verifyMockSession(active.token, owner);
    const rows = session.issuedMockQuestions(manifest)!;
    const reserved = rows.filter(q => texasReserved(courseKey, q.questionNum));
    expect(reserved).toHaveLength(3);
    expect(active.questions.every(q => !("correctIndex" in q) && !("explanation" in q))).toBe(true);
    expect(active.duration).toBe(["tx-water-a", "tx-wastewater-a"].includes(courseKey) ? 21600 : 10800);
    if (courseKey === "us-texas-class-d-water") {
      expect(rows).toHaveLength(60);
      expect(rows.filter(q => q.isCalc)).toHaveLength(8);
      for (const area of mockBlueprintForBank(courseKey, 1)!)
        expect(rows.filter(q => q.module === area.module)).toHaveLength(area.total);
    } else expect(rows).toHaveLength(100);
    const answers = rows.map(({ questionNum, correctIndex }) => ({ questionNum, selectedIndex: correctIndex })).reverse();
    const submit = () => exam.submitMock({ sessionId: active.sessionId, sessionToken: active.token,
      examType: active.examType, bankKey: courseKey, answers });
    const single = answers.find(a => !texasReserved(courseKey, a.questionNum))!;
    const correct = single.selectedIndex;
    single.selectedIndex = 5;
    await expect(submit()).rejects.toThrow(/available response/);
    single.selectedIndex = correct;
    const partial = answers.find(a => a.questionNum === reserved[0].questionNum)!;
    partial.selectedIndex = reserved[0].options.slice(0, 4).findIndex(opt => reserved[0].options[reserved[0].correctIndex].includes(opt));
    expect(partial.selectedIndex).toBeGreaterThanOrEqual(0);
    answers.find(a => a.questionNum === reserved[1].questionNum)!.selectedIndex = 14; // all four
    const result = await submit();
    expect(result).toMatchObject({ score: rows.length - 2, total: rows.length, passed: true, unavailableCount: 0 });
    expect(result.review.find(q => q.questionNum === reserved[0].questionNum)?.correctIndex).toBe(reserved[0].correctIndex);
  });

  it.each(["IL-4", "IL-3", "IL-2", "IL-1"] as const)("scores a signed Illinois %s grade including technical reserves", async municipalGrade => {
    const courseKey = "il-wastewater-treatment";
    const { exam } = fixture(courseKey);
    const active = await exam.startMock({ courseKey, municipalGrade });
    const manifest = verifyMockSession(active.token, mockOwner({ userId: null, studentEmail }));
    expect(manifest.municipalGrade).toBe(municipalGrade);
    const rows = session.issuedMockQuestions(manifest)!;
    expect(rows.filter(r => r.isCalc)).toHaveLength(10);
    expect(rows.some(r => r.questionNum >= 85001)).toBe(true);
    const answers = rows.map(({ questionNum, correctIndex }, index) => ({
      questionNum, selectedIndex: index < 70 ? correctIndex : null,
    }));
    expect(await exam.submitMock({ sessionId: active.sessionId, sessionToken: active.token, bankKey: courseKey,
      examType: active.examType, answers })).toMatchObject({ score: 70, total: 100, passed: true, unavailableCount: 0 });
  });

  it.each(["ok-water-distribution", "ok-wastewater-collection"])("scores combined %s on 100 points", async courseKey => {
    const { exam } = fixture(courseKey);
    for (const correct of [34, 35]) {
      const active = await exam.startMock({ courseKey });
      expect(active.duration).toBe(10800);
      const manifest = verifyMockSession(active.token, mockOwner({ userId: null, studentEmail }));
      const items = session.issuedMockQuestions(manifest)!;
      expect(items).toHaveLength(50);
      expect(items.filter(q => q.questionNum >= 83001)).toHaveLength(15);
      const answers = items.map(({ questionNum, correctIndex }, index) => ({
        questionNum, selectedIndex: index < correct ? correctIndex : null,
      })).reverse();
      expect(await exam.submitMock({ sessionId: active.sessionId, sessionToken: active.token, bankKey: courseKey,
        examType: active.examType, answers })).toMatchObject({ score: correct * 2, total: 100, passed: correct >= 35, unavailableCount: 0 });
    }
  });

  it.each(["I", "II"] as const)("enforces Delaware Level %s binary choices and threshold", async municipalGrade => {
    const courseKey = "de-wastewater-treatment";
    const { exam } = fixture(courseKey);
    for (const correct of [74, 75]) {
      const active = await exam.startMock({ courseKey, municipalGrade });
      const manifest = verifyMockSession(active.token, mockOwner({ userId: null, studentEmail }));
      const items = session.issuedMockQuestions(manifest)!;
      const binary = items.filter(q => q.options.length === 2);
      expect(binary).toHaveLength(10);
      expect(active.questions.every(q => !("correctIndex" in q) && !("explanation" in q))).toBe(true);
      const answers = items.map(({ questionNum, correctIndex }, index) => ({
        questionNum, selectedIndex: index < correct ? correctIndex : null,
      })).reverse();
      const request = { sessionId: active.sessionId, sessionToken: active.token, bankKey: courseKey, examType: active.examType, answers };
      await expect(exam.submitMock({ ...request, answers: answers.map(a =>
        a.questionNum === binary[0].questionNum ? { ...a, selectedIndex: 2 } : a) })).rejects.toThrow("true or false");
      expect(await exam.submitMock(request)).toMatchObject({ score: correct, total: 100, passed: correct >= 75, unavailableCount: 0 });
    }
  });

  it.each([
    ["de-water-distribution", 100, 75, 10800], ["de-water-treatment", 100, 75, 10800],
    ["de-wastewater-treatment", 100, 75, 10800], ["ms-wastewater-collection", 100, 70, 14400],
  ] as const)("enforces the signed %s pass mark and duration", async (courseKey, total, threshold, duration) => {
    const { exam } = fixture(courseKey);
    for (const score of [threshold - 1, threshold]) {
      const active = await exam.startMock({ courseKey });
      expect(active.duration).toBe(duration);
      const manifest = verifyMockSession(active.token, mockOwner({ userId: null, studentEmail }));
      const rows = session.issuedMockQuestions(manifest)!;
      expect(rows).toHaveLength(total);
      const answers = rows.map(({ questionNum, correctIndex }, index) => ({
        questionNum, selectedIndex: index < score ? correctIndex : null,
      }));
      expect(await exam.submitMock({ sessionId: active.sessionId, sessionToken: active.token, bankKey: courseKey,
        examType: active.examType, answers })).toMatchObject({ score, total, passed: score >= threshold, unavailableCount: 0 });
    }
  });

  it.each([
    ["I", 80, 9000, 45, 95, 135, 10, 5],
    ["IV", 64, 14400, 0, 90, 128, 15, 8],
    ["V", 70, 14400, 0, 98, 140, 16, 8],
  ] as const)("grades California %s against both limits and keeps the original full-length practice available",
    async (municipalGrade, count, seconds, statements, minimum, total, mathCount, minMath) => {
      const courseKey = "ca-wastewater-treatment-" + municipalGrade.toLowerCase();
      const { exam } = fixture(courseKey);
      const owner = mockOwner({ userId: null, studentEmail });
      const general = await exam.startMock({ courseKey });
      expect(general.questions).toHaveLength(count);
      expect(general.questions.every(q => q.options.length === 4)).toBe(true);
      expect(verifyMockSession(general.token, owner).municipalGrade).toBeUndefined();
      await expect(exam.startMock({ courseKey, municipalGrade: "II" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
      for (const [score, math, passed] of [
        [minimum - (statements ? 1 : 2), minMath, false],
        [minimum, minMath - 1, false],
        [minimum, minMath, true],
      ] as const) {
        const active = await exam.startMock({ courseKey, municipalGrade });
        expect(active.duration).toBe(seconds);
        expect(active.questions).toHaveLength(count);
        expect(active.questions.every((q, i) => q.options.length === (i < statements ? 2 : 4)
          && !("correctIndex" in q || "explanation" in q))).toBe(true);
        const issued = session.issuedMockQuestions(verifyMockSession(active.token, owner))!;
        expect(issued.every((q, i) => q.isCalc === (i >= count - mathCount))).toBe(true);
        const choices = statements ? 20 : score / 2 - math;
        const binary = statements ? score - math * 4 - 2 * choices : 0;
        const answers = issued.map(({ questionNum, correctIndex }, i) => ({
          questionNum, selectedIndex: (i < binary || (i >= statements && i < statements + choices)
            || i >= count - math) ? correctIndex : null,
        })).reverse();
        const submission = { sessionId: active.sessionId, sessionToken: active.token, bankKey: courseKey, examType: active.examType, answers };
        if (statements) await expect(exam.submitMock({ ...submission, answers: answers.map(a => a.questionNum === issued[0].questionNum
          ? { ...a, selectedIndex: 2 } : a) })).rejects.toMatchObject({ code: "BAD_REQUEST" });
        const result = await exam.submitMock(submission);
        expect(result).toMatchObject({ score, total, passed, persisted: true, unavailableCount: 0 });
        expect(result.review.every(row => row.scored && row.correctIndex !== null)).toBe(true);
        expect(verifyMockReviewContext(active.token, result.reviewToken!, owner).municipalGrade).toBe(municipalGrade);
      }
    });

  it.each([
    ["II", 90, 9000, 50, 105, 150, 4],
    ["III", 61, 12600, 25, 68, 97, 2],
  ] as const)("requires both California grade %s thresholds even when answers are reordered",
    async (municipalGrade, count, duration, binary, minimum, total, mathPoints) => {
      const courseKey = "ca-wastewater-treatment";
      const { exam, results, attempts } = fixture(courseKey);
      const owner = mockOwner({ userId: null, studentEmail });
      expect((await exam.startMock({ courseKey })).questions).toHaveLength(100);
      for (const [score, math, passed] of [[minimum - 1, 5, false], [minimum, 4, false], [minimum, 5, true]] as const) {
        const active = await exam.startMock({ courseKey, municipalGrade });
        const manifest = verifyMockSession(active.token, owner);
        expect(active.duration).toBe(duration);
        expect(active.questions).toHaveLength(count);
        expect(active.questions.every((q, i) => q.options.length === (i < binary ? 2 : 4)
          && !("correctIndex" in q || "explanation" in q))).toBe(true);
        const issued = session.issuedMockQuestions(manifest)!;
        expect(issued.filter(row => row.isCalc)).toHaveLength(10);
        const single = score - math * mathPoints - 2 * (count - binary - 10);
        const answers = issued.map(({ questionNum, correctIndex }, i) => ({
          questionNum, selectedIndex: i < single || (i >= binary && i < count - 10 + math) ? correctIndex : null,
        })).reverse();
        const submission = { sessionId: active.sessionId, sessionToken: active.token, bankKey: courseKey, examType: active.examType, answers };
        await expect(exam.submitMock({ ...submission, answers: answers.map(a => a.questionNum === issued[0].questionNum
          ? { ...a, selectedIndex: 2 } : a) })).rejects.toMatchObject({ code: "BAD_REQUEST" });
        const result = await exam.submitMock(submission);
        expect(result).toMatchObject({ score, total, passed, persisted: true, unavailableCount: 0 });
        expect(result.review.every(row => row.scored && row.correctIndex !== null)).toBe(true);
        expect(verifyMockReviewContext(active.token, result.reviewToken!, owner).municipalGrade).toBe(municipalGrade);
        expect(await exam.submitMock(submission)).toEqual(result);
      }
      expect(attempts).toHaveLength(3 * count);
      expect(results.map(row => row.passed)).toEqual(["no", "no", "yes"]);
    });

  it.each(["mi-wastewater-treatment", "nc-water-treatment", "us-class1-water"])(
    "saves %s against a verified restored pass and rejects a different owner", async courseKey => {
      const { results } = fixture(courseKey, undefined, 2025);
      const exam = appRouter.createCaller({ ...context, studentEmail: null }).exam;
      const accessToken = await issueSubscriptionToken({ email: studentEmail, examTypes: [courseKey] });
      const other = await issueSubscriptionToken({ email: "other@example.test", examTypes: [courseKey] });
      const choice = courseKey === "us-class1-water" ? { studyState: "HI" as const }
        : { municipalGrade: courseKey === "mi-wastewater-treatment" ? "C" as const : "D-Well" as const };
      const active = await exam.startMock({ courseKey, accessToken, ...choice });
      const manifest = verifyMockSession(active.token, mockOwner({ userId: null, studentEmail }));
      const input = {
        sessionId: active.sessionId, sessionToken: active.token, bankKey: courseKey, examType: active.examType,
        answers: manifest.questionNums.map(questionNum => ({ questionNum, selectedIndex: null })),
      };
      await expect(exam.submitMock({ ...input, accessToken: other })).rejects.toMatchObject({ code: "BAD_REQUEST" });
      await expect(exam.submitMock({ ...input, accessToken })).resolves.toMatchObject({ persisted: true });
      expect(results).toHaveLength(1);
      expect(results[0].studentEmail).toBe(studentEmail);
    });

  it.each([
    ["wpi-class2-water-coll", "AZ", 110],
    ["wpi-class2-water-coll", undefined, 100],
    ["wpi-class2-water", "AZ", 110],
    ["wpi-class4-wastewater", "AZ", 110],
  ] as const)("saves a restored shared pass for %s (%s) exactly once, with access still required", async (courseKey, studyState, count) => {
    const { attempts, results } = fixture(courseKey, undefined, 2025);
    const exam = appRouter.createCaller({ ...context, studentEmail: null }).exam;
    const accessToken = await issueSubscriptionToken({ email: studentEmail, examTypes: [courseKey] });
    const active = await exam.startMock({ courseKey, accessToken, studyState, usPractice: studyState ? true : undefined });
    expect(active.questions).toHaveLength(count);
    const receipt = { sessionToken: active.token, accessToken };
    const submission = { ...receipt, bankKey: courseKey, examType: active.examType, sessionId: active.sessionId,
      answers: active.questions.map(q => ({ questionNum: q.id, selectedIndex: 0 })) };
    vi.mocked(resolveAccessForRequest).mockResolvedValue(false);
    await expect(exam.recoverMock({ courseKey, ...receipt })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(exam.submitMock(submission)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(results).toHaveLength(0);
    expect(attempts).toHaveLength(0);
    vi.mocked(resolveAccessForRequest).mockResolvedValue(true);
    const recovery = await exam.recoverMock({ courseKey, ...receipt });
    expect(recovery).toMatchObject({ mode: "owned", sessionId: active.sessionId, deadline: active.deadline,
      questionNums: active.questions.map(q => q.id) });
    if (recovery.mode !== "owned") throw new Error("Expected a signed learner");
    // Class IV treatment already has 110 items with no regional marker.
    expect(recovery.region).toBe(courseKey === "wpi-class4-wastewater" ? undefined : studyState);
    const other = await issueSubscriptionToken({ email: "other@example.test", examTypes: [courseKey] });
    await expect(exam.recoverMock({ courseKey, ...receipt, accessToken: other })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(exam.submitMock({ ...submission, accessToken: other })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    const graded = await exam.submitMock(submission);
    expect(graded).toMatchObject({ persisted: true, total: 100 });
    expect(await exam.submitMock(submission)).toEqual(graded);
    expect(results).toHaveLength(1);
    expect(results[0].studentEmail).toBe(studentEmail);
    expect(attempts).toHaveLength(100);
  });

  it("does not attach an older anonymous attempt to a restored pass", async () => {
    const courseKey = "mi-wastewater-treatment";
    const { results } = fixture(courseKey);
    const exam = appRouter.createCaller({ ...context, studentEmail: null }).exam;
    const accessToken = await issueSubscriptionToken({ email: studentEmail, examTypes: [courseKey] });
    const active = await exam.startMock({ courseKey });
    const result = await exam.submitMock({ sessionId: active.sessionId, sessionToken: active.token, bankKey: courseKey,
      examType: active.examType, accessToken, answers: active.questions.map(q => ({ questionNum: q.id, selectedIndex: null })) });
    expect(result.persisted).toBe(false);
    expect(results).toHaveLength(0);
  });

  it.each([["mi-wastewater-treatment", 60001], ["nc-water-treatment", 50001],
    ["in-wastewater-treatment", 61001], ["in-wastewater-treatment", 61999]] as const)(
    "omits private %s mock-only items from guest review", async (examType, questionId) => {
      const rows = [{ questionId, correct: "no" }, { questionId: 19, correct: "no" }];
      const db = { select: () => ({ from: () => ({ where: () => ({ orderBy: () => ({ limit: async () => rows }) }) }) }) };
      vi.mocked(getDb).mockResolvedValue(db as unknown as NonNullable<Awaited<ReturnType<typeof getDb>>>);
      const { quiz } = appRouter.createCaller({ ...context, studentEmail: null });
      const guestToken = "synthetic-guest-review";
      expect(await quiz.getMissedQuestions({ guestToken, examType, limit: 1 })).toEqual({ questionIds: [19], total: 1 });
      rows.pop();
      expect(await quiz.getMissedQuestions({ guestToken, examType })).toEqual({ questionIds: [], total: 0 });
      expect(await quiz.getMissedQuestions({ guestToken, examType: "other" })).toEqual({ questionIds: [questionId], total: 1 });
    });

  it("keeps the same unavailable point total when a double-value item retires before submission", async () => {
    const courseKey = "mi-wastewater-treatment";
    const { exam, rows } = fixture(courseKey);
    const active = await exam.startMock({ courseKey, municipalGrade: "C" });
    const retired = active.questions.slice(50).find(q => rows.some(row => row.questionNum === q.id))!;
    rows.splice(rows.findIndex(row => row.questionNum === retired.id), 1);
    const submission = {
      sessionId: active.sessionId, sessionToken: active.token, bankKey: courseKey, examType: active.examType,
      answers: active.questions.map(q => ({ questionNum: q.id, selectedIndex: null })),
    };
    const result = await exam.submitMock(submission);
    expect(result).toMatchObject({ total: 100, score: 0, unavailableCount: 2 });
    expect(await exam.submitMock(submission)).toEqual(result);
  });

  it.each([
    ["mi-wastewater-treatment", "C", 75, 18000, 70],
    ["mi-wastewater-treatment", "D", 75, 18000, 70],
    ["nc-water-treatment", "A-Surface", 70, 10800, 49],
    ["nc-water-treatment", "B-Surface", 45, 10800, 32],
    ["nc-water-treatment", "C-Surface", 45, 10800, 32],
    ["nc-water-treatment", "A-Well", 70, 10800, 49],
    ["nc-water-treatment", "B-Well", 45, 10800, 32],
    ["nc-water-treatment", "C-Well", 45, 10800, 32],
    ["nc-water-treatment", "D-Well", 45, 10800, 32],
    ["nm-water-treatment", "WS3", 120, 10800, 84],
  ] as const)("scores %s %s using signed positions and current supplemental content", async (courseKey, municipalGrade, count, duration, minimum) => {
    const { exam, results, attempts } = fixture(courseKey);
    const owner = mockOwner({ userId: null, studentEmail });
    const generic = await exam.startMock({ courseKey });
    expect(generic.questions).toHaveLength(100);
    expect(generic.duration).toBe(10800);
    const points = count === 75;
    const total = points ? 100 : count;
    for (const passed of [false, true]) {
      const active = await exam.startMock({ courseKey, municipalGrade });
      const manifest = verifyMockSession(active.token, owner);
      expect(active).toMatchObject({ duration, municipalGrade, preview: false });
      expect(active.deadline - manifest.startedAt).toBe(duration * 1000);
      expect(active.questions.every(q => !("correctIndex" in q || "explanation" in q))).toBe(true);
      expect(scoredMockQuestionNums(manifest)).toHaveLength(count);
      const issued = session.issuedMockQuestions(manifest)!;
      expect(new Set(issued.map(row => row.questionNum)).size).toBe(count);
      const score = minimum - Number(!passed);
      // All 25 double-value items plus 19/20 single-value answers. Reverse
      // the request so browser submission order cannot influence weighting.
      const answers = issued.map(({ questionNum, correctIndex }, i) => ({
        questionNum, selectedIndex: (points ? i >= 50 || i < score - 50 : i < score) ? correctIndex : null,
      })).reverse();
      const submission = { sessionId: active.sessionId, sessionToken: active.token, bankKey: courseKey, examType: active.examType, answers };
      await expect(exam.submitMock({ ...submission, answers: answers.slice(1) })).rejects.toMatchObject({ code: "BAD_REQUEST" });
      const result = await exam.submitMock(submission);
      expect(result).toMatchObject({ score, total, passed, persisted: true, unavailableCount: 0 });
      expect(result.review.every(item => item.correctIndex !== null && item.scored)).toBe(true);
      expect(Object.values(result.moduleBreakdown).reduce((sum, group) => sum + group.total, 0)).toBe(total);
      expect(Object.values(result.moduleBreakdown).reduce((sum, group) => sum + group.correct, 0)).toBe(score);
      expect(verifyMockReviewContext(active.token, result.reviewToken!, owner).municipalGrade).toBe(municipalGrade);
      expect(await exam.submitMock(submission)).toEqual(result);
    }
    expect(attempts).toHaveLength(count * 2);
    expect(results.map(r => [r.score, r.total])).toEqual([[minimum - 1, total], [minimum, total]]);
    expect(scoredMockQuestionNums(verifyMockSession(generic.token, owner))).toHaveLength(100);
  });

  it.each([
    ["fl-wastewater-treatment", "D", 7200],
    ["in-wastewater-treatment", "I-SP", 10800],
    ["oh-water-treatment", "OH-A", 7200],
    ["oh-wastewater-treatment", "OH-A", 7200],
  ] as const)("binds %s %s to 50 questions, its own deadline and a 35/50 pass", async (courseKey, municipalGrade, duration) => {
    const { exam, results, attempts, rows } = fixture(courseKey);
    const owner = mockOwner({ userId: null, studentEmail });
    const regular = await exam.startMock({ courseKey });
    expect(regular.duration).toBe(10800);
    expect(regular.questions).toHaveLength(100);
    const answersById = new Map(rows.map(row => [row.questionNum, row.correctIndex]));
    for (const score of [34, 35]) {
      const active = await exam.startMock({ courseKey, municipalGrade });
      expect(active.municipalGrade).toBe(municipalGrade);
      expect(active.duration).toBe(duration);
      expect(active.questions).toHaveLength(50);
      expect(active.questions.some(q => "correctIndex" in q || "explanation" in q)).toBe(false);
      const manifest = verifyMockSession(active.token, owner);
      expect(manifest.municipalGrade).toBe(municipalGrade);
      expect(active.deadline - manifest.startedAt).toBe(duration * 1000);
      expect(new Set(scoredMockQuestionNums(manifest)).size).toBe(50);
      const answers = active.questions.map(({ id }, i) => ({
        questionNum: id, selectedIndex: i < score ? answersById.get(id)! : null,
      }));
      const submission = { sessionId: active.sessionId, sessionToken: active.token, bankKey: courseKey, examType: active.examType, answers };
      await expect(exam.submitMock({ ...submission, answers: answers.slice(1) })).rejects.toMatchObject({ code: "BAD_REQUEST" });
      const result = await exam.submitMock(submission);
      expect(result).toMatchObject({ score, total: 50, pct: score * 2, passed: score === 35, persisted: true, unavailableCount: 0 });
      expect(result.review.every(q => q.scored && q.correctIndex === answersById.get(q.questionNum))).toBe(true);
      expect(verifyMockReviewContext(active.token, result.reviewToken!, owner).municipalGrade).toBe(municipalGrade);
      expect((await exam.submitMock(submission)).score).toBe(score);
    }
    expect(results.map(r => r.total)).toEqual([50, 50]);
    expect(attempts).toHaveLength(100);
    expect(scoredMockQuestionNums(verifyMockSession(regular.token, owner))).toHaveLength(100);
    vi.mocked(resolveAccessForRequest).mockResolvedValue(false);
    await expect(exam.startMock({ courseKey, municipalGrade })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it.each(["IN-I", "IN-II", "IN-III", "IN-IV"] as const)(
    "signs and scores Indiana %s including its private questions at the 70-point boundary", async municipalGrade => {
      const courseKey = "in-wastewater-treatment";
      const { exam, rows, attempts, results } = fixture(courseKey);
      const owner = mockOwner({ userId: null, studentEmail });
      const reserve = (id: number) => id >= 61001 && id <= 61999;
      expect(rows.some(q => reserve(q.questionNum))).toBe(false);
      for (const score of [69, 70]) {
        const active = await exam.startMock({ courseKey, municipalGrade });
        const ids = active.questions.map(q => q.id);
        expect(active).toMatchObject({ municipalGrade, duration: 10800, preview: false });
        expect(ids).toHaveLength(100);
        expect(new Set(ids).size).toBe(100);
        expect(active.questions.every(q => q.options.length === 4)).toBe(true);
        expect(JSON.stringify(active.questions)).not.toMatch(/"(?:correctIndex|explanation|steps|tip|scored)":/);
        const manifest = verifyMockSession(active.token, owner);
        expect(manifest).toMatchObject({ courseKey, bankKey: courseKey, municipalGrade, questionNums: ids });
        expect(active.deadline - manifest.startedAt).toBe(10_800_000);
        expect(scoredMockQuestionNums(manifest)).toEqual(ids);
        const issued = session.issuedMockQuestions(manifest)!;
        const supplements = issued.filter(q => reserve(q.questionNum));
        expect(ids).not.toContain(13);
        expect(ids.filter(id => id >= 61101 && id <= 61108)).toHaveLength(municipalGrade === "IN-I" ? 5 : 4);
        expect(ids.filter(id => id >= 61201 && id <= 61208)).toHaveLength(municipalGrade === "IN-I" ? 0 : 5);
        expect(supplements.every(isCurrentIndianaSupplement)).toBe(true);
        // A reserved question must be capable of earning the 70th point.
        const pivotal = supplements[0].questionNum;
        const correct = new Set(ids.filter(id => id !== pivotal).slice(0, 69));
        if (score === 70) correct.add(pivotal);
        const answers = issued.map(({ questionNum, correctIndex }) => ({
          questionNum, selectedIndex: correct.has(questionNum) ? correctIndex : null,
        })).reverse();
        const input = { sessionId: active.sessionId, sessionToken: active.token, bankKey: courseKey, examType: active.examType, answers };
        await expect(exam.submitMock({ ...input, answers: answers.filter(q => q.questionNum !== pivotal) }))
          .rejects.toMatchObject({ code: "BAD_REQUEST" });
        vi.mocked(resolveAccessForRequest).mockResolvedValueOnce(false);
        await expect(exam.submitMock(input)).rejects.toMatchObject({ code: "FORBIDDEN" });
        const result = await exam.submitMock(input);
        expect(result).toMatchObject({ score, total: 100, passed: score === 70, persisted: true, unavailableCount: 0 });
        expect(verifyMockReviewContext(active.token, result.reviewToken!, owner).municipalGrade).toBe(municipalGrade);
        for (const { questionNum, correctIndex, explanation } of supplements) {
          expect(result.review.find(q => q.questionNum === questionNum)).toEqual({ questionNum, scored: true, correctIndex, explanation });
        }
        expect(attempts.find(q => q.sessionId === active.sessionId && q.questionId === pivotal)?.correct)
          .toBe(score === 70 ? "yes" : "no");
        expect(await exam.submitMock(input)).toEqual(result);
      }
      expect(results.map(q => q.score)).toEqual([69, 70]);
      expect(attempts).toHaveLength(200);

      // Simulate a migrated database, then exercise the real signed transfer
      // reconstruction without disclosing the grading keys at the destination.
      vi.spyOn(handoff, "canTransferMock").mockResolvedValueOnce(true);
      const draft = await exam.startMock({ courseKey, municipalGrade });
      const currentIdx = draft.questions.findIndex(q => reserve(q.id));
      expect(currentIdx).toBeGreaterThanOrEqual(0);
      const progress = { currentIdx, flagged: [currentIdx], selected: draft.questions.map((_, i) => i === currentIdx ? 1 : null) };
      const form = handoff.transferForm(courseKey, undefined, municipalGrade);
      const resumed = handoff.unpackTransfer(owner, form, draft.token, progress);
      expect(resumed).toMatchObject({ municipalGrade, deadline: draft.deadline, progress });
      expect(resumed.questions).toEqual(draft.questions);
      expect(JSON.stringify(resumed.questions)).not.toMatch(/"(?:correctIndex|explanation|steps|tip|scored)":/);
      const wrongForm = handoff.transferForm(courseKey, undefined, municipalGrade === "IN-I" ? "IN-II" : "IN-I");
      expect(() => handoff.unpackTransfer(owner, wrongForm, draft.token, progress)).toThrow();
      const otherOwner = mockOwner({ userId: null, studentEmail: "other@example.test" });
      expect(() => handoff.unpackTransfer(otherOwner, form, draft.token, progress)).toThrow();
      vi.mocked(resolveAccessForRequest).mockResolvedValue(false);
      await expect(exam.transferMock({ action: "save", courseKey, municipalGrade, sessionToken: draft.token, progress }))
        .rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(exam.startMock({ courseKey, municipalGrade })).rejects.toMatchObject({ code: "FORBIDDEN" });
    });

  it("rejects foreign grades, conflicting state hints and incomplete municipal pools", async () => {
    const courseKey = "fl-wastewater-treatment";
    const { exam, rows } = fixture(courseKey);
    for (const request of [
      { courseKey, municipalGrade: "I-SP" },
      { courseKey, municipalGrade: "D", studyState: "AZ" },
      { courseKey: "fl-water-distribution-l3", municipalGrade: "D" },
      { courseKey: "in-wastewater-treatment", municipalGrade: "D" },
      { courseKey: "in-wastewater-treatment", municipalGrade: "II" },
      { courseKey: "in-wastewater-treatment", municipalGrade: "IN-I", studyState: "AZ" },
      { courseKey: "in-wastewater-treatment", municipalGrade: "IN-IV", extendedPractice: true },
      { courseKey: "in-water-treatment", municipalGrade: "IN-III" },
      { courseKey: "mi-wastewater-treatment", municipalGrade: "IN-II" },
    ] as const) await expect(exam.startMock(request)).rejects.toMatchObject({ code: "BAD_REQUEST" });
    rows.splice(30);
    await expect(exam.startMock({ courseKey, municipalGrade: "D" })).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
  });

  // The Ohio local selector draws the whole form, including the extra ten,
  // from one class plan. This checks a class-specific module before grading.
  it.each([
    ["oh-water-treatment", "OH-I", "Disinfection and CT", 15],
    ["oh-water-treatment", "OH-II", "Filtration", 18],
    ["oh-water-treatment", "OH-III", "Disinfection and CT", 18],
    ["oh-wastewater-treatment", "OH-I", "Nutrient removal", 5],
    ["oh-wastewater-treatment", "OH-II", "Nutrient removal", 8],
    ["oh-wastewater-treatment", "OH-III", "Nutrient removal", 12],
    ["oh-water-distribution", "OH-I", "Pumps and pressure", 12],
    ["oh-water-distribution", "OH-II", "Pumps and pressure", 18],
    ["oh-wastewater-collection", "OH-I", "Lift stations and pumps", 12],
    ["oh-wastewater-collection", "OH-II", "Lift stations and pumps", 19],
  ] as const)("binds Ohio %s %s to 100 scored and ten hidden items", async (courseKey, municipalGrade, module, quota) => {
    const { exam, results, attempts } = fixture(courseKey);
    const owner = mockOwner({ userId: null, studentEmail });
    for (const score of [69, 70]) {
      const active = await exam.startMock({ courseKey, municipalGrade, studyState: score === 69 ? "OH" : undefined });
      const manifest = verifyMockSession(active.token, owner);
      const ids = active.questions.map(q => q.id);
      expect(active).toMatchObject({ municipalGrade, duration: 10800, preview: false });
      expect(active.deadline - manifest.startedAt).toBe(10800_000);
      expect(manifest).toMatchObject({ courseKey, bankKey: courseKey, municipalGrade, questionNums: ids });
      expect(new Set(ids).size).toBe(110);
      expect(active.questions.filter(q => q.module === module)).toHaveLength(quota);
      expect(active.questions.every(q => !("scored" in q || "correctIndex" in q || "explanation" in q))).toBe(true);
      const scored = new Set(scoredMockQuestionNums(manifest));
      expect(scored.size).toBe(100);
      const issued = session.issuedMockQuestions(manifest)!;
      let index = 0;
      const answers = issued.map(({ questionNum, correctIndex }) => ({
        questionNum, selectedIndex: (scored.has(questionNum) ? index++ < score : score === 69) ? correctIndex : null,
      })).reverse();
      const input = { sessionId: active.sessionId, sessionToken: active.token, bankKey: courseKey, examType: active.examType, answers };
      // Dropping the hidden ten must not turn the issued draw into a generic exam.
      await expect(exam.submitMock({ ...input, answers: answers.filter(a => scored.has(a.questionNum)) }))
        .rejects.toMatchObject({ code: "BAD_REQUEST" });
      const result = await exam.submitMock(input);
      expect(result).toMatchObject({ score, total: 100, passed: score === 70, persisted: true, unavailableCount: 0 });
      // Review and attempt rows follow submitted order. Score membership
      // stays attached to the original question IDs in the signed session.
      expect(result.review.map(q => [q.questionNum, q.scored])).toEqual(
        answers.map(a => [a.questionNum, scored.has(a.questionNum)]));
      expect(Object.values(result.moduleBreakdown).reduce((n, group) => n + group.total, 0)).toBe(100);
      expect(verifyMockReviewContext(active.token, result.reviewToken!, owner)).toEqual(manifest);
      expect(await exam.submitMock(input)).toEqual(result);
      const saved = attempts.filter(a => a.sessionId === active.sessionId);
      expect(saved.map(a => a.questionId)).toEqual(answers.filter(a => scored.has(a.questionNum)).map(a => a.questionNum));
      expect(saved.filter(a => a.correct === "yes")).toHaveLength(score);
    }
    expect(results.map(r => [r.courseKey, r.score, r.total, r.passed])).toEqual([
      [courseKey, 69, 100, "no"], [courseKey, 70, 100, "yes"],
    ]);
  });

  it.each([
    "oh-water-treatment", "oh-water-distribution", "oh-wastewater-treatment", "oh-wastewater-collection",
    "us-class1-water", "us-class1-water-dist", "wpi-class2-water", "wpi-class3-water", "wpi-class2-water-dist",
  ])("keeps the generic %s session fully scored after issuing an Ohio form", async courseKey => {
    const { exam } = fixture(courseKey, courseKey.startsWith("wpi-") ? waterWeights : undefined, 2025);
    const owner = mockOwner({ userId: null, studentEmail });
    const original = await exam.startMock({ courseKey });
    const request = courseKey.startsWith("oh-") ? { courseKey, municipalGrade: "OH-I" as const }
      : { courseKey, studyState: "OH" as const };
    const ohio = await exam.startMock(request);
    expect(ohio.questions).toHaveLength(110);
    const legacy = verifyMockSession(original.token, owner);
    expect(legacy.municipalGrade).toBeUndefined();
    expect(legacy.pretestState).toBeUndefined();
    expect(original.questions).toHaveLength(100);
    expect(scoredMockQuestionNums(legacy)).toEqual(original.questions.map(q => q.id));
    vi.mocked(resolveAccessForRequest).mockResolvedValueOnce(false);
    await expect(exam.startMock(request)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("rejects unsupported Ohio classes, foreign banks and conflicting selections before reading a bank", async () => {
    const { exam } = fixture("oh-water-treatment");
    for (const request of [
      { courseKey: "oh-water-treatment", municipalGrade: "II" },
      { courseKey: "oh-water-treatment", municipalGrade: "OH-I", studyState: "AZ" },
      { courseKey: "oh-water-distribution", municipalGrade: "OH-A" },
      { courseKey: "oh-wastewater-collection", municipalGrade: "OH-III" },
      { courseKey: "oh-wastewater-treatment", municipalGrade: "OH-I", extendedPractice: true },
      { courseKey: "nc-water-treatment", municipalGrade: "OH-I" },
      { courseKey: "us-class1-water", municipalGrade: "OH-I", studyState: "OH" },
      { courseKey: "wpi-class1-water", studyState: "OH" },
      { courseKey: "wpi-class1-water-dist", studyState: "OH" },
      { courseKey: "wpi-class4-water", studyState: "OH" },
      { courseKey: "wpi-class3-water-dist", studyState: "OH" },
      { courseKey: "wpi-class1-wastewater", studyState: "OH" },
      { courseKey: "wpi-class2-water-coll", studyState: "OH" },
    ] as const) await expect(exam.startMock(request)).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(getDb).not.toHaveBeenCalled();
  });

  it("refuses an incomplete Ohio class pool even with enough rows for general practice", async () => {
    const courseKey = "oh-water-treatment";
    const { exam, rows } = fixture(courseKey);
    for (const row of rows) if (row.module === "Disinfection and CT") row.module = "Other";
    expect(rows).toHaveLength(250);
    for (const municipalGrade of ["OH-A", "OH-III"] as const) {
      await expect(exam.startMock({ courseKey, municipalGrade })).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    }
  });

  const cases = editions.flatMap(([state, courseKey, quotas]) =>
    [69, 70].map(score => ({ state, courseKey, quotas, score })));
  it.each(cases)("scores $state $courseKey at $score/100 with 10 hidden pretests", async ({ state, courseKey, quotas, score }) => {
    const water = drinkingWater(courseKey);
    const targets = state === "UT" || (water && courseKey.startsWith("wpi-")) ? quotas : undefined;
    const version = state === "AZ" || state === "MO" || state === "OH" ? 2025 : 1;
    if (state === "MO") atMissouriTime();
    const labels = water && state !== "UT" ? wpiWaterModules(courseKey) : undefined;
    const { bankKey, rows, modules, results, attempts, exam } = fixture(courseKey, labels ? undefined : targets, version, labels);
    const studyState = state === "UT" ? undefined : state;
    const spec = mockSpecification(courseKey, studyState);
    expect(spec).toMatchObject({ courseKey, bankKey, count: 110, scoredCount: 100, duration: 10800, passThreshold: 0.7 });
    const active = await exam.startMock(studyState ? { courseKey, studyState } : { courseKey });
    expect(resolveAccessForRequest).toHaveBeenCalledWith(expect.anything(), courseKey, expect.anything());
    expect(active).toMatchObject({ duration: 10800, examType: courseKey, preview: false });
    expect(active).not.toHaveProperty("generalPractice");
    expect(active).not.toHaveProperty("reviewToken");
    const ids = active.questions.map(q => q.id);
    expect(ids).toHaveLength(110);
    expect(new Set(ids).size).toBe(110);
    const safe = new Set(["id", "module", "question", "options", "diagramId", "diagramAlt"]);
    expect(active.questions.every(q => Object.keys(q).every(key => safe.has(key)))).toBe(true);
    const readable = Buffer.from(active.token.split(".")[0], "base64url").toString();
    expect(readable).not.toMatch(/unscored|scoredQuestionNums|correctIndex|Private explanation|operator@example/i);
    expect(JSON.parse(readable)).toMatchObject({ scoring: expect.any(String), issuedSnapshot: expect.any(String) });
    const owner = mockOwner({ userId: null, studentEmail });
    const manifest = verifyMockSession(active.token, owner);
    expect(manifest).toMatchObject({ sessionId: active.sessionId, courseKey, bankKey, questionNums: ids });
    expect(manifest.pretestState).toBe(courseKey === "wpi-class4-wastewater" && state !== "MO" ? undefined : state);
    expect(active.deadline - manifest.startedAt).toBe(10800 * 1000);
    // Only the server can read this set. Make every pretest answer correct
    // at 69 and leave all ten blank at 70 to detect either grading error.
    const scored = new Set(scoredMockQuestionNums(manifest));
    expect(scored.size).toBe(100);
    if ((state === "AZ" || state === "MO" || state === "OH") && (courseKey.startsWith("us-class1-")
      || courseKey === "wpi-class4-wastewater" || courseKey === "wpi-class4-water-coll")) {
      checkScoredBlueprint(bankKey, version, rows.filter(q => scored.has(q.questionNum)));
    }
    const byId = new Map(rows.map(q => [q.questionNum, q]));
    let answered = 0;
    const answers = ids.map(questionNum => {
      const right = scored.has(questionNum) ? answered++ < score : score === 69;
      return { questionNum, selectedIndex: right ? byId.get(questionNum)!.correctIndex : null };
    });
    const submission = { sessionId: active.sessionId, sessionToken: active.token, examType: active.examType, bankKey: courseKey, answers };
    await expect(exam.submitMock({ ...submission, answers: answers.filter(a => scored.has(a.questionNum)) }))
      .rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(results).toHaveLength(0);
    expect(attempts).toHaveLength(0);
    const result = await exam.submitMock(submission);
    expect(result).toMatchObject({ score, pct: score, total: 100, passed: score === 70, persisted: true, unavailableCount: 0 });
    expect(result.review).toEqual(ids.map(questionNum => ({
      questionNum, scored: scored.has(questionNum), correctIndex: byId.get(questionNum)!.correctIndex,
      explanation: byId.get(questionNum)!.explanation,
    })));
    expect(result.review.filter(q => !q.scored)).toHaveLength(10);
    expect(verifyMockReviewContext(active.token, result.reviewToken!, owner)).toEqual(manifest);
    expect(modules.map(m => result.moduleBreakdown[m].total)).toEqual(quotas);
    expect(Object.values(result.moduleBreakdown).reduce((n, area) => n + area.correct, 0)).toBe(score);
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({
      sessionId: active.sessionId, courseKey, bankKey: courseKey, stream: water ? "water" : "wastewater",
      score, total: 100, passed: score === 70 ? "yes" : "no", studentEmail,
    });
    expect(JSON.parse(results[0].moduleBreakdown!)).toEqual(result.moduleBreakdown);
    expect(attempts.map(a => a.questionId)).toEqual([...scored]);
    expect(attempts.filter(a => a.correct === "yes")).toHaveLength(score);
    expect(attempts.filter(a => a.selectedIndex === null)).toHaveLength(100 - score);
    expect(attempts.every(a => a.quizMode === "mock" && a.courseKey === courseKey && a.sessionId === active.sessionId)).toBe(true);
    expect(await exam.submitMock(submission)).toEqual(result);
    expect(results).toHaveLength(1);
    expect(attempts).toHaveLength(100);
    expect(trackEvent).toHaveBeenCalledTimes(1);
    expect(trackEvent).toHaveBeenCalledWith("mock_exam_completed", expect.objectContaining({
      extra: { passed: score === 70, totalQuestions: 100 },
    }));
  });

  it("keeps the old form valid across midnight and rejects early Missouri requests even with an advanced client clock", async () => {
    atMissouriTime(-1);
    const courseKey = "wpi-class2-water";
    const { exam } = fixture(courseKey, undefined, 1, treatmentWater);
    await expect(exam.startMock({ courseKey, studyState: "MO" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(getDb).not.toHaveBeenCalled();
    const existing = await exam.startMock({ courseKey });
    vi.setSystemTime(switchTime);
    const active = await exam.startMock({ courseKey, studyState: "MO" });
    const owner = mockOwner({ userId: null, studentEmail });
    const old = verifyMockSession(existing.token, owner);
    expect(old.questionNums).toHaveLength(100);
    expect(scoredMockQuestionNums(old)).toEqual(old.questionNums);
    expect(active.questions).toHaveLength(110);
    const issued = verifyMockSession(active.token, owner);
    expect(issued.pretestState).toBe("MO");
    expect(scoredMockQuestionNums(issued)).toHaveLength(100);
    expect(() => scoredMockQuestionNums({ ...issued, startedAt: switchTime - 1 })).toThrow("Invalid scoring plan");
  });

  it.each(["us-class1-water-dist", "wpi-class1-water", "wpi-class4-water-coll", "mo-water-treatment", "mo-wastewater-collection"])(
    "rejects an explicit Missouri grade request on %s", async courseKey => {
      atMissouriTime();
      const { exam } = fixture(courseKey);
      await expect(exam.startMock({ courseKey, studyState: "MO" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
      expect(getDb).not.toHaveBeenCalled();
    });

  it("requires the Missouri pass and keeps every sample item within a mapped subject on retry", async () => {
    atMissouriTime();
    const courseKey = "wpi-class4-water-dist";
    const { exam, rows } = fixture(courseKey, [25, 25, 25, 25], 1, distributionWater);
    const request = { courseKey, studyState: "MO" as const };
    vi.mocked(resolveAccessForRequest).mockResolvedValueOnce(false);
    await expect(exam.startMock(request)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(getDb).not.toHaveBeenCalled();
    const issue = vi.spyOn(session, "issueMockSession").mockImplementationOnce(() => {
      throw new session.MockReviewTooLargeError();
    });
    const counts = [23, 21, 30, 26];
    for (const [i, row] of rows.entries()) {
      const area = Math.floor(i / 60);
      if (i % 60 >= counts[area] + (area === 2 ? 10 : 0)) row.module = "General";
      else if (area === 2) row.module = "Water Quality Monitoring & Laboratory Analysis";
    }
    const active = await exam.startMock(request);
    expect(issue).toHaveBeenCalledTimes(2);
    expect(active.questions).toHaveLength(110);
    expect(active.questions.every(item => distributionWater.includes(item.module))).toBe(true);
    const manifest = verifyMockSession(active.token, mockOwner({ userId: null, studentEmail }));
    const scored = new Set(scoredMockQuestionNums(manifest));
    expect(distributionWater.map(area => active.questions.filter(q => scored.has(q.id) && q.module === area).length)).toEqual(counts);
    rows[0].module = "General";
    await expect(exam.startMock(request)).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
  });

  it.each(["wpi-class1-water", "wpi-class1-water-dist"])("does not extend the Arizona format to the Canadian %s bank", async courseKey => {
    const { exam } = fixture(courseKey);
    const active = await exam.startMock({ courseKey, studyState: "AZ" });
    const manifest = verifyMockSession(active.token, mockOwner({ userId: null, studentEmail }));
    expect(manifest.pretestState).toBeUndefined();
    expect(active.questions).toHaveLength(100);
    expect(scoredMockQuestionNums(manifest)).toEqual(active.questions.map(q => q.id));
  });

  it.each(["wpi-class4-water-coll", "wpi-class4-wastewater"])("keeps the reviewed 2025 Class IV draw for Nevada %s", async courseKey => {
    const { exam, modules, rows } = fixture(courseKey, undefined, 2025);
    const active = await exam.startMock({ courseKey, studyState: "NV" });
    expect(active).toMatchObject({ uses2025Blueprint: true });
    expect(active.questions).toHaveLength(110);
    const manifest = verifyMockSession(active.token, mockOwner({ userId: null, studentEmail }));
    const scored = new Set(scoredMockQuestionNums(manifest));
    const areas = modules.map(m => rows.filter(q => q.module === m && scored.has(q.questionNum)));
    // Topic, recall and calculation totals apply only to the scored subset.
    expect(areas.map(group => [group.length, group.filter(q => q.cognitiveLevel === "recall").length,
      group.filter(q => q.isCalc === "yes").length])).toEqual(courseKey.endsWith("-coll")
      ? [[23,5,3], [23,4,5], [16,3,1], [20,5,0], [18,3,7]]
      : [[28,6,7], [42,7,4], [15,7,0], [15,5,5]]);
  });

  it("excludes malformed worked steps from Arizona drinking-water questions and pretests", async () => {
    const courseKey = "wpi-class3-water-dist";
    const { exam, rows } = fixture(courseKey);
    rows.length = 112;
    Object.assign(rows[0], { steps: JSON.stringify(["Legacy string step"]) });
    Object.assign(rows[1], { steps: JSON.stringify([{ l: "Missing content" }]) });
    const active = await exam.startMock({ courseKey, studyState: "AZ" });
    expect(active.questions).toHaveLength(110);
    expect(new Set(active.questions.map(q => q.id))).toEqual(new Set(rows.slice(2).map(q => q.questionNum)));
    rows.pop();
    await expect(exam.startMock({ courseKey, studyState: "AZ" })).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
  });

  it.each(["legacy", "current"])("keeps the scored mix and complete explanations on an oversized Arizona water redraw (%s labels)", async labels => {
    const courseKey = "wpi-class4-water-dist";
    const { exam, modules, rows } = fixture(courseKey, [23, 21, 30, 26], 1, labels === "current" ? distributionWater : undefined);
    const issue = vi.spyOn(session, "issueMockSession").mockImplementationOnce(() => {
      throw new session.MockReviewTooLargeError();
    });
    const long = new Set<number>();
    for (const row of rows) {
      if ((row.questionNum - 1000) % 60 >= 40) {
        row.explanation = "Detailed review ".repeat(100);
        long.add(row.questionNum);
      }
    }
    const active = await exam.startMock({ courseKey, studyState: "AZ" });
    expect(issue).toHaveBeenCalledTimes(2);
    expect(!!active.generalPractice).toBe(labels === "legacy");
    const manifest = verifyMockSession(active.token, mockOwner({ userId: null, studentEmail }));
    const scored = new Set(scoredMockQuestionNums(manifest));
    expect(modules.map(m => rows.filter(q => q.module === m && scored.has(q.questionNum)).length))
      .toEqual([23, 21, 30, 26]);
    const snapshot = session.issuedMockQuestions(manifest)!;
    expect(snapshot).toHaveLength(110);
    expect(snapshot.every(q => !long.has(q.questionNum) && q.explanation === "Private explanation " + q.questionNum)).toBe(true);
  });

  it.each(["us-class1-water", "us-class1-water-dist"])("requires the classified outline for Hawaii %s only", async courseKey => {
    const { exam } = fixture(courseKey);
    await expect(exam.startMock({ courseKey, studyState: "HI" })).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    expect((await exam.startMock({ courseKey })).questions).toHaveLength(100);
  });

  it.each(["us-class1-water", "us-class1-water-dist"])("retries Hawaii %s without losing any joint quotas", async courseKey => {
    const { exam, rows } = fixture(courseKey, undefined, 2025);
    const long = new Set<number>();
    for (const row of rows) {
      if ((row.questionNum - 1000) % 60 >= 52) {
        row.explanation = "Detailed feedback ".repeat(80);
        long.add(row.questionNum);
      }
    }
    const issue = vi.spyOn(session, "issueMockSession").mockImplementationOnce(() => { throw new session.MockReviewTooLargeError(); });
    const active = await exam.startMock({ courseKey, studyState: "HI" });
    expect(issue).toHaveBeenCalledTimes(2);
    const manifest = verifyMockSession(active.token, mockOwner({ userId: null, studentEmail }));
    const scored = new Set(scoredMockQuestionNums(manifest));
    checkScoredBlueprint(courseKey, 2025, rows.filter(row => scored.has(row.questionNum)));
    const snapshot = session.issuedMockQuestions(manifest)!;
    expect(snapshot).toHaveLength(110);
    expect(snapshot.every(q => !long.has(q.questionNum) && q.explanation === "Private explanation " + q.questionNum)).toBe(true);
  });

  it("redraws an oversized form once with the same scored mix and ten hidden items", async () => {
    const courseKey = "wpi-class2-wastewater";
    const { exam, modules, rows } = fixture(courseKey);
    const issue = vi.spyOn(session, "issueMockSession").mockImplementationOnce(() => {
      throw new session.MockReviewTooLargeError();
    });
    const active = await exam.startMock({ courseKey, studyState: "NV" });
    expect(issue).toHaveBeenCalledTimes(2);
    expect(active.questions).toHaveLength(110);
    const manifest = verifyMockSession(active.token, mockOwner({ userId: null, studentEmail }));
    const scored = new Set(scoredMockQuestionNums(manifest));
    expect(modules.map(m => rows.filter(q => q.module === m && scored.has(q.questionNum)).length))
      .toEqual([45, 30, 15, 10]);
  });

  it("stops after a single redraw and never retries unrelated issuance errors", async () => {
    const courseKey = "ut-wastewater-collection";
    const { exam } = fixture(courseKey);
    const issue = vi.spyOn(session, "issueMockSession").mockImplementation(() => {
      throw new session.MockReviewTooLargeError();
    });
    await expect(exam.startMock({ courseKey })).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    expect(issue).toHaveBeenCalledTimes(2);
    issue.mockClear().mockImplementationOnce(() => { throw new Error("Invalid exam"); });
    await expect(exam.startMock({ courseKey })).rejects.toThrow("Invalid exam");
    expect(issue).toHaveBeenCalledTimes(1);
  });

  it("keeps Canadian regulator feedback out of both scored and unscored U.S. mock items", async () => {
    const courseKey = "wpi-class3-wastewater";
    const { exam, rows } = fixture(courseKey);
    // Force every row onto the form. A Canadian reference occurs only in the
    // explanation, so checking active prompts alone would miss the defect.
    rows.length = 110;
    const request = { courseKey, studyState: "OR" } as const;
    const row = rows[0];
    row.explanation = "Submit through ECCC’s online reporting portal.";
    await expect(exam.startMock(request)).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });

    row.explanation = "Check the Québec discharge permit.";
    await expect(exam.startMock(request)).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });

    row.explanation = "Submit through the permit authority’s online reporting portal.";
    const active = await exam.startMock(request);
    const owner = mockOwner({ userId: null, studentEmail });
    const issued = session.issuedMockQuestions(verifyMockSession(active.token, owner))!;
    expect(issued).toHaveLength(110);
    expect(issued.find(item => item.questionNum === row.questionNum)?.explanation).toBe(row.explanation);
  });

  it("checks the pass before reading the bank and never shortens an incomplete form", async () => {
    const courseKey = "ut-wastewater-collection";
    const { exam, rows, results } = fixture(courseKey);
    vi.mocked(resolveAccessForRequest).mockResolvedValueOnce(false);
    await expect(exam.startMock({ courseKey })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(getDb).not.toHaveBeenCalled();
    rows.length = 109;
    await expect(exam.startMock({ courseKey })).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    expect(results).toHaveLength(0);
  });
});

describe("US drinking water and wastewater exam formats", () => {
  // Synthetic metadata in original bank order. In the 50-question draw all
  // four remainders are .5, so the first two modules win the extra places.
  const scaled: Record<number, number[]> = {
    80: [30, 23, 17, 10], 40: [15, 12, 8, 5], 50: [19, 15, 10, 6],
  };
  const formats: {
    courseKey: string; studyState?: "SD" | "SC" | "HI"; hours?: number; scored?: number; extras?: number; percent?: number;
  }[] = [
    { courseKey: "us-class1-water", studyState: "SD", extras: 10 },
    { courseKey: "us-class1-water-dist", studyState: "SD", extras: 10 },
    { courseKey: "us-class1-water", studyState: "HI", extras: 10 },
    { courseKey: "us-class1-water-dist", studyState: "HI", extras: 10 },
    { courseKey: "wi-water-treatment", scored: 80, percent: 75 },
    { courseKey: "wi-water-distribution", scored: 40, percent: 75 },
    { courseKey: "wi-wastewater-general", scored: 50, percent: 75 },
    { courseKey: "wi-wastewater-ss-basic", scored: 50, percent: 75 },
    { courseKey: "fl-water-distribution-l3", scored: 50, hours: 2 },
    { courseKey: "tx-water-a", hours: 6 },
    { courseKey: "tx-wastewater-a", hours: 6 },
    { courseKey: "us-texas-class-d-water", scored: 60 },
    { courseKey: "wpi-class4-water", studyState: "SC", hours: 4 },
    { courseKey: "wpi-class4-water-dist", studyState: "SC", hours: 4 },
    { courseKey: "wpi-class4-wastewater", studyState: "SC", hours: 4, extras: 10 },
  ];
  const boundaries = formats.flatMap(({ courseKey, studyState, hours = 3, scored = 100, extras = 0, percent = 70 }) =>
    [false, true].map(passed => ({ courseKey, studyState, hours, scored, extras, passed,
      score: Math.ceil(scored * percent / 100) - (passed ? 0 : 1) })));

  it.each(boundaries)("saves $score/$scored for $courseKey under the issued rules", async ({
    courseKey, studyState, hours, scored, extras, passed, score,
  }) => {
    const version = courseKey === "us-texas-class-d-water" ? 1 : 2025;
    const { exam, rows, modules, results, attempts } = fixture(courseKey, scaled[scored] ? waterWeights : undefined, version);
    const active = await exam.startMock({ courseKey, studyState });
    const ids = active.questions.map(q => q.id);
    expect(ids).toHaveLength(scored + extras);
    expect(new Set(ids).size).toBe(scored + extras);
    expect(active.duration).toBe(hours * 3600);
    expect(active.questions.every(q => !("scored" in q || "correctIndex" in q || "explanation" in q))).toBe(true);
    const manifest = verifyMockSession(active.token, mockOwner({ userId: null, studentEmail }));
    expect(active.deadline - manifest.startedAt).toBe(hours * 3600_000);
    if (studyState === "SD" || studyState === "HI") expect(manifest.pretestState).toBe(studyState);
    const included = new Set(scoredMockQuestionNums(manifest));
    expect(included.size).toBe(scored);
    const draw = rows.filter(q => included.has(q.questionNum));
    if (studyState === "SD" || studyState === "HI" || courseKey === "us-texas-class-d-water" || courseKey === "wpi-class4-wastewater") {
      checkScoredBlueprint(courseKey, version, draw);
    } else if (scaled[scored]) {
      expect(modules.map(m => draw.filter(q => q.module === m).length)).toEqual(scaled[scored]);
    }
    const keys = new Map(rows.map(q => [q.questionNum, q.correctIndex]));
    let index = 0;
    const answers = ids.map(questionNum => {
      const correct = included.has(questionNum) ? index++ < score : !passed;
      return { questionNum, selectedIndex: correct ? keys.get(questionNum)! : null };
    });
    const input = { sessionId: active.sessionId, sessionToken: active.token, examType: active.examType, bankKey: courseKey, answers };
    const result = await exam.submitMock(input);
    expect(result).toMatchObject({ score, total: scored, passed, pct: Math.round(score / scored * 100), persisted: true });
    expect(result.review.filter(q => !q.scored).map(q => q.questionNum)).toEqual(ids.filter(id => !included.has(id)));
    expect(Object.values(result.moduleBreakdown).reduce((sum, group) => sum + group.total, 0)).toBe(scored);
    expect(await exam.submitMock(input)).toEqual(result);
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ courseKey, score, total: scored, passed: passed ? "yes" : "no",
      stream: courseKey.includes("wastewater") ? "wastewater" : "water" });
    expect(attempts.map(q => q.questionId)).toEqual([...included]);
    expect(attempts.filter(q => q.correct === "yes")).toHaveLength(score);
  });

  it.each(["us-class1-water", "us-class1-water-dist", "wpi-class4-water", "wpi-class4-water-dist",
    "wpi-class4-water-coll", "tx-water-b", "tx-wastewater-d", "fl-water-treatment-c"])("keeps %s at its normal 100 items and three hours", async courseKey => {
    const { exam } = fixture(courseKey, undefined, 2025);
    const active = await exam.startMock(courseKey === "wpi-class4-water-coll" ? { courseKey, studyState: "SC" } : { courseKey });
    expect(active.duration).toBe(10800);
    expect(active.questions).toHaveLength(100);
    const manifest = verifyMockSession(active.token, mockOwner({ userId: null, studentEmail }));
    expect(scoredMockQuestionNums(manifest)).toEqual(active.questions.map(q => q.id));
  });
});

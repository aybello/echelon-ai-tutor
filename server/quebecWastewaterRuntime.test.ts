// Exercise the standard study router with only the two reviewed-in-progress
// registrations substituted. No products, payments or real learners.
import { syntheticWastewaterPool } from "../shared/quebecWastewater.fixture";
import { beforeEach, expect, it, vi } from "vitest";
import { questions, questionBankMeta, moduleOverviews, mockHandoffs } from "../drizzle/schema";
import { QUEBEC_WASTEWATER_BANKS } from "../shared/quebecWastewater";
import { getActiveIndividualProductByKey } from "../shared/products";
import { resolveCourseKey } from "../shared/courseRegistry";
import { classifyAppRoute } from "../shared/appRoutes";
import { prepareAppFallback } from "./staticHead";
import { ENV } from "./_core/env";
import { mockOwner, scoredMockQuestionNums, verifyMockSession } from "./mockExamSession";
import { transferForm, unpackTransfer } from "./mockHandoff";

vi.mock("../shared/quebecWastewaterRelease", () => ({ RELEASED_QC_WASTEWATER: ["qc-ow1", "qc-ow2"] }));
const stub = vi.hoisted(() => ({ getDb: vi.fn(), access: vi.fn(), write: vi.fn() }));
vi.mock("./db", () => ({ getDb: stub.getDb }));
vi.mock("./stripe/stripe", () => ({ stripe: {} }));
vi.mock("./_core/accessService", async original => ({
  ...await original<typeof import("./_core/accessService")>(), resolveAccessForRequest: stub.access,
}));
vi.mock("./teams/attemptAttribution", () => ({
  resolveAttemptAttribution: async () => ({ orgId: null, organizationMemberId: null, flexLicenceId: null }),
  validateIssuedAttribution: async () => ({ orgId: null, organizationMemberId: null, flexLicenceId: null }),
}));
vi.mock("./analytics", () => ({ trackEvent: vi.fn().mockResolvedValue(undefined), hashAnalyticsEmail: vi.fn(), hashAnalyticsAnonymousId: vi.fn() }));
vi.mock("./assessmentActivity", async original => ({ ...await original<typeof import("./assessmentActivity")>(),
  issueAssessmentActivity: async () => ({ tracking: false, recorded: false, source: "observed" }),
}));
import { appRouter } from "./routers";

const email = "review@example.test";
function caller(studentEmail: string | null = email) {
  return appRouter.createCaller({ user: null, studentEmail,
    req: { headers: { dnt: "1" }, get: () => "test-agent", ip: "192.0.2.3" }, res: {} } as any);
}
let pool: ReturnType<typeof syntheticWastewaterPool>;
let handoff: boolean;
function prepare(key: Parameters<typeof syntheticWastewaterPool>[0]) {
  const bank = QUEBEC_WASTEWATER_BANKS.find(b => b.courseKey === key)!;
  pool = syntheticWastewaterPool(key);
  const modules = [...new Set(pool.map(q => q.module))];
  const meta = { bankKey: bank.bankKey, modules: JSON.stringify(modules), totalQuestions: pool.length };
  const overviewsJson = JSON.stringify(Object.fromEntries(modules.map(title => [title, {
    title, intro: "Introduction fictive.", keyPoints: [{ heading: "Exemple", body: "Texte fictif." }], examTips: [],
  }])));
  const db = {
    select() {
      let result: unknown[] = [];
      const chain = {
        from(table: unknown) {
          if (table === mockHandoffs && !handoff) throw Object.assign(new Error("Fixture"), { code: "ER_NO_SUCH_TABLE" });
          if (table === questions) result = pool.map(q => ({ ...q, id: q.questionNum + 5000, options: JSON.stringify(q.options) }));
          if (table === questionBankMeta) result = [meta];
          if (table === moduleOverviews) result = [{ bankKey: bank.bankKey, overviewsJson }];
          return chain;
        },
        where: () => chain, orderBy: () => chain, groupBy: () => chain, for: () => chain,
        limit: async (n: number) => result.slice(0, n),
        then: (resolve: any, reject: any) => Promise.resolve(result).then(resolve, reject),
      };
      return chain;
    },
    insert: () => ({ values: stub.write }), transaction: (work: any) => work(db),
  };
  stub.getDb.mockResolvedValue(db);
  return bank;
}
beforeEach(() => {
  vi.clearAllMocks();
  ENV.cookieSecret = "private-fixture-only";
  stub.access.mockResolvedValue(true);
  stub.write.mockResolvedValue([]);
  handoff = false;
});
for (const bank of QUEBEC_WASTEWATER_BANKS) {
  const { courseKey, bankKey } = bank;
  it(courseKey + " uses the same private 15-question preview, verified flashcards and metadata", async () => {
    prepare(courseKey);
    expect(resolveCourseKey(courseKey)).toMatchObject({ examFamily: "qc-state", track: "wastewater-treatment", teamAssignable: false });
    expect(getActiveIndividualProductByKey(courseKey)).toBeUndefined();
    for (const tool of ["pratique", "examen", "cartes"]) {
      const url = "/quebec/" + tool + "/" + courseKey;
      expect(classifyAppRoute(url).kind).toBe("public");
      const page = prepareAppFallback("<html><head></head><body></body></html>", url);
      expect(page.status).toBe(200);
      expect(page.html).toContain("noindex");
    }
    const { quiz } = caller();
    const meta = await quiz.getBankMeta({ bankKey });
    const notes = await quiz.getModuleOverviews({ bankKey });
    expect(meta?.totalQuestions).toBe(250);
    expect(pool.filter(row => row.isCalc === "yes")).toHaveLength(50);
    expect(new Set(Object.keys(notes!))).toEqual(new Set(meta!.modules));
    stub.access.mockResolvedValue(false);
    const trial = await quiz.getQuestions({ bankKey: courseKey });
    expect(trial.locked).toBe(true);
    expect(trial.questions).toHaveLength(15);
    const repeat = await quiz.getQuestions({ bankKey: courseKey });
    expect(repeat.questions.map(q => q.id).sort()).toEqual(trial.questions.map(q => q.id).sort());
    await expect(caller().exam.startMock({ courseKey, qcProfile: bank.profiles[0].id })).rejects.toMatchObject({ code: "FORBIDDEN" });
    stub.access.mockResolvedValue(true);
    const cards = await quiz.getQuestions({ bankKey: courseKey, previewSurface: "flashcards" });
    expect(cards.locked).toBe(false);
    expect(cards.questions.some(q => !q.isCalc)).toBe(true);
    expect(cards.questions.every(q => pool.some(row => row.questionNum === q.id))).toBe(true);
  });
  it(courseKey + " rejects missing, ambiguous, mixed-market and underfilled forms", async () => {
    prepare(courseKey);
    const { exam } = caller();
    const qcProfile = bank.profiles[0].id;
    for (const input of [{ courseKey }, { courseKey, qcProfile, studyState: "MO" as const },
      { courseKey, qcProfile, usPractice: true as const }, { courseKey, qcProfile, extendedPractice: true as const },
      { courseKey: "qc-opa", qcProfile }, { courseKey: "qc-ow3", qcProfile },
      { courseKey, qcProfile: courseKey === "qc-ow1" ? "initial" as const : "acces" as const }]) {
      await expect(exam.startMock(input)).rejects.toMatchObject({ code: "BAD_REQUEST" });
    }
    await expect(caller(null).exam.startMock({courseKey,qcProfile})).rejects.toMatchObject({code:"FORBIDDEN"});
    pool = pool.filter(q => !bank.domains[1].modules.includes(q.module));
    await expect(exam.startMock({ courseKey, qcProfile })).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    expect(stub.write).not.toHaveBeenCalled();
  });
  for (const { id: qcProfile, practiceCount } of bank.profiles) {
    const form = { courseKey, qcProfile };
    const passing = Math.ceil(practiceCount * 0.6);
    it.each([passing - 1, passing])(courseKey + " " + qcProfile + " grades %i and preserves the signed deadline", async correct => {
      prepare(courseKey);
      const { exam } = caller();
      const issued = await exam.startMock(form);
      expect(issued).toMatchObject({ qcProfile, duration: 10800, preview: false, transferable: false });
      expect(issued.questions).toHaveLength(practiceCount);
      const manifest = verifyMockSession(issued.token, mockOwner({ userId: null, studentEmail: email }));
      expect(manifest.qcProfile).toBe(qcProfile);
      expect(scoredMockQuestionNums(manifest)).toEqual(issued.questions.map(q => q.id));
      expect(manifest.deadline - manifest.startedAt).toBe(10800000);
      const recovery = { courseKey, sessionToken: issued.token };
      const restored = await exam.recoverMock(recovery);
      expect(restored).toMatchObject({ qcProfile, deadline: issued.deadline, questions: issued.questions });
      for (const q of issued.questions) {
        for (const field of ["correctIndex", "correctAnswer", "explanation", "steps"]) expect(q).not.toHaveProperty(field);
      }
      await expect(caller("other@example.test").exam.recoverMock(recovery)).rejects.toThrow();
      stub.access.mockResolvedValue(false);
      await expect(exam.recoverMock(recovery)).rejects.toMatchObject({ code: "FORBIDDEN" });
      stub.access.mockResolvedValue(true);
      const result = await exam.submitMock({ sessionId: issued.sessionId, sessionToken: issued.token,
        bankKey: courseKey, examType: issued.examType, stream: "wastewater",
        answers: issued.questions.map((q, i) => ({ questionNum: q.id, selectedIndex:
          (pool.find(row => row.questionNum === q.id)!.correctIndex + Number(i >= correct)) % 4 })) });
      expect(result).toMatchObject({ persisted: true, total: practiceCount, score: correct, passed: correct >= passing });
      expect(stub.write.mock.calls[0][0]).toMatchObject({ bankKey, courseKey, stream: "wastewater", score: correct });
      expect(stub.write.mock.calls[1][0]).toHaveLength(practiceCount);
    });
    it(courseKey + " " + qcProfile + " preserves the form on device transfer", async () => {
      prepare(courseKey);
      handoff = true;
      const issued = await caller().exam.startMock(form);
      expect(issued.transferable).toBe(true);
      const signedOwner = mockOwner({ userId: null, studentEmail: email });
      const progress = { selected: issued.questions.map(() => null), flagged: [0], currentIdx: 1 };
      const move = (key: string) => unpackTransfer(signedOwner, key, issued.token, progress);
      const same = transferForm(courseKey, undefined, undefined, false, qcProfile);
      const other = transferForm(courseKey, undefined, undefined, false, bank.profiles.find(p => p.id !== qcProfile)!.id);
      expect(move(same)).toMatchObject({ qcProfile, deadline: issued.deadline, progress, questions: issued.questions });
      expect(() => move(other)).toThrow();
      expect(() => move(transferForm(courseKey))).toThrow();
    });
  }
}

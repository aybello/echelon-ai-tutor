import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { questionBankMeta, questions } from "../drizzle/schema";
import { ENV } from "./_core/env";
import type { TrpcContext } from "./_core/context";
import { resolveAccessForRequest } from "./_core/accessService";
import { getDb } from "./db";
import { issuedMockQuestions, mockOwner, verifyMockSession } from "./mockExamSession";
import { appRouter } from "./routers";

// Importing the aggregate route must not initialize an unrelated billing client.
vi.mock("./stripe/stripe", () => ({ stripe: {} }));
vi.mock("./db", async original => ({ ...await original<typeof import("./db")>(), getDb: vi.fn() }));
vi.mock("./_core/accessService", async original => ({ ...await original<typeof import("./_core/accessService")>(), resolveAccessForRequest: vi.fn() }));
vi.mock("./teams/attemptAttribution", async original => ({ ...await original<typeof import("./teams/attemptAttribution")>(), resolveAttemptAttribution: vi.fn(async () => ({ orgId: null, organizationMemberId: null, flexLicenceId: null })) }));
vi.mock("./assessmentActivity", async original => ({ ...await original<typeof import("./assessmentActivity")>(), issueAssessmentActivity: vi.fn(async () => ({ tracking: false })) }));

const identity = { userId: null, studentEmail: "mock-options@example.invalid" };
const caller = appRouter.createCaller({ user: null, studentEmail: identity.studentEmail, req: { headers: {} }, res: {} } as TrpcContext);
const validOptions = ["First", "Second", "Third", "Fourth"];
const initialKey = ENV.cookieSecret;

function question(questionNum: number, options = validOptions, bankKey = "class1-water") {
  // Physical row keys must not replace the durable per-bank question number.
  return { id: questionNum + 9000, questionNum, bankKey, module: "Safety", question: `Fixture ${questionNum}`,
    options: JSON.stringify(options), correctIndex: 1, explanation: "Fixture explanation", isCalc: "no" };
}

function useBank(rows: ReturnType<typeof question>[]) {
  vi.mocked(getDb).mockResolvedValue({ select: () => ({ from(table: unknown) {
    if (table !== questions && table !== questionBankMeta) throw new Error("Unexpected table");
    const result = table === questions ? rows : [{ bankKey: rows[0].bankKey, modules: '["Safety"]', moduleTargets: "{}" }];
    return { where: () => Object.assign(Promise.resolve(result), {
      orderBy: () => Promise.resolve(result), limit: () => Promise.resolve(result),
    }) };
  } }) } as unknown as NonNullable<Awaited<ReturnType<typeof getDb>>>);
}

beforeEach(() => {
  ENV.cookieSecret = "local-option-fixture-only";
  // A stable no-swap shuffle forces the defective first rows into the old sample.
  vi.spyOn(Math, "random").mockReturnValue(0.999999);
});
afterEach(() => { ENV.cookieSecret = initialKey; vi.restoreAllMocks(); });

describe("mock question eligibility before sampling", () => {
  it("fills the signed full mock from valid alternatives without re-keying or reordering choices", async () => {
    vi.mocked(resolveAccessForRequest).mockResolvedValue(true);
    const valid = Array.from({ length: 100 }, (_, i) => question(i + 201));
    useBank([question(41, ["A", "", "C", "D"]), question(42, ["", "B", "C", "D"]), ...valid]);

    const issued = await caller.exam.startMock({ courseKey: "class1-water" });
    const manifest = verifyMockSession(issued.token, mockOwner(identity));
    const ids = valid.map(q => q.questionNum);
    expect(manifest.questionNums).toEqual(ids);
    expect(issued.questions.map(q => q.id)).toEqual(ids);
    expect(issuedMockQuestions(manifest)?.map(q => [q.questionNum, q.options, q.correctIndex]))
      .toEqual(ids.map(id => [id, validOptions, 1]));
  });

  it("fills only the bounded Water OIT mock preview, keeping cross-stream content out", async () => {
    vi.mocked(resolveAccessForRequest).mockResolvedValue(false);
    const valid = Array.from({ length: 31 }, (_, i) => question(i + 301, validOptions, "oit"));
    useBank([question(41, ["A", "", "C", "D"], "oit"),
      { ...question(42, validOptions, "oit"), module: "Wastewater Treatment" }, ...valid]);

    const issued = await caller.exam.startMock({ courseKey: "oit" });
    expect(issued.preview).toBe(true);
    const manifest = verifyMockSession(issued.token, mockOwner(identity));
    expect(manifest.questionNums).toEqual(valid.slice(0, 30).map(q => q.questionNum));
    expect(issued.questions.map(q => q.id)).toEqual(manifest.questionNums);
    await expect(caller.exam.startMock({ courseKey: "class1-water" })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("reports insufficient valid coverage instead of issuing a short paid mock", async () => {
    vi.mocked(resolveAccessForRequest).mockResolvedValue(true);
    useBank([question(41, ["A", "", "C", "D"]), ...Array.from({ length: 99 }, (_, i) => question(i + 201))]);
    await expect(caller.exam.startMock({ courseKey: "class1-water" })).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
  });
});

import { createHash } from "node:crypto";
import { decodeJwt } from "jose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nyMockVersion } from "../shared/nyExamPrep";
import { sdMockProfile, sdMockProfiles, sdMockVersion } from "../shared/sdWastewaterMock";
import { treatmentMockVersion } from "../shared/treatmentGradeMock";
import type { TrpcContext } from "./_core/context";
import { wastewaterCourseRouter } from "./routers/wastewaterCourseRouter";
import { createSignedMock } from "./signedMock";
import * as access from "./wastewaterCourses/access";
import { banks, prompt, validateWastewaterGrades, VERSION } from "./wastewaterCourses/banks";
import { sdGradePool } from "./wastewaterCourses/sdWastewaterMock";
import { selectScoredByTopic } from "./wastewaterCourses/treatmentGradeMock";

vi.mock("./tutorTurn", () => ({ executeTutorTurn: vi.fn(async () => ({ reply: "Practice feedback" })) }));

const plant = "us-ww-sd-treatment", sewer = "us-ww-sd-collection";
const formats = [plant, sewer].flatMap(key =>
  ["all", "I", "II", "III", "IV", ...(key === plant ? ["SP"] : [])].map(grade => ({ key, grade })));
const invalid = { code: "BAD_REQUEST" };
const blank = (n: number) => Array<number | null>(n).fill(null);
const scope = (key: string, grade: string) => ({
  key, version: VERSION, sdMock: { grade, version: sdMockVersion },
} as const);
const learner = () => wastewaterCourseRouter.createCaller({
  user: null, studentEmail: "learner@example.test", res: { setHeader() {} },
} as unknown as TrpcContext);

beforeEach(() => {
  vi.stubEnv("JWT_SECRET", "synthetic-sd-grade-test-key");
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-20T18:00:00Z"));
  vi.spyOn(access, "hasWastewaterPass").mockResolvedValue(true);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("South Dakota wastewater mock reserves", () => {
  it("separates classes and the treatment-only pond credential", () => {
    const available = Object.keys(banks).flatMap(key => sdMockProfiles(key).map(p => key + "." + p.grade));
    expect(available.sort()).toEqual(formats.map(p => p.key + "." + p.grade).sort());
    expect(sdMockProfile(plant, "general")).toBeUndefined();
    expect(() => sdGradePool(banks[sewer]!, sdMockProfile(plant, "SP")!)).toThrow();
  });

  it.each(formats)("rotates complete, private questions for $key $grade", ({ key, grade }) => {
    const bank = banks[key]!;
    const profile = sdMockProfile(key, grade)!;
    const pond = grade === "SP";
    const pool = sdGradePool(bank, profile);
    expect(profile).toMatchObject({ durationMinutes: 180, passPercent: 70,
      questions: pond ? 50 : 110, unscored: pond ? 0 : 10 });
    expect(profile.topics).toHaveLength(pond ? 5 : 10);
    expect(pool.length).toBeGreaterThan(profile.questions);
    validateWastewaterGrades({ ...bank, mock: pool });
    expect(pool.every(q => q.id.startsWith("sd.pond.") === pond && !q.id.includes(".local."))).toBe(true);
    const rotate = pool.map((_, i) => i), seen = new Set<string>();
    for (let i = 0; i < pool.length; i++) {
      const indices = selectScoredByTopic(profile, pool, rotate);
      expect(indices.length).toBe(pond ? 50 : 100);
      for (const id of indices) seen.add(pool[id]!.id);
      rotate.push(rotate.shift()!);
    }
    expect(seen.size).toBe(pool.length);
    expect(() => selectScoredByTopic(profile, pool, rotate.slice(1))).toThrow();
    expect(() => selectScoredByTopic(profile, pool, rotate.map(() => 0))).toThrow();
    const short = pool.filter(q => q.area !== profile.topics[0]!.area);
    expect(() => selectScoredByTopic(profile, short, short.map((_, i) => i))).toThrow();
  });

  it("reserves more advanced decisions at higher grades without changing chapter identities", () => {
    for (const key of [plant, sewer]) {
      const levels = ["I", "II", "all", "III", "IV"].map(grade => {
        const pool = sdGradePool(banks[key]!, sdMockProfile(key, grade)!);
        return pool.reduce((sum, q) => sum + { e: -1, m: 0, h: 1 }[q.difficulty], 0) / pool.length;
      });
      for (let i = 1; i < levels.length; i++) expect(levels[i]).toBeGreaterThan(levels[i - 1]!);
    }
  });

  it("pins the scored outlines and all reserved rows referenced by draft and receipt indexes", () => {
    expect(sdMockVersion).toBe("sd-ww-2026-12-v1");
    for (const [key, expected] of [
      [plant, "424bbd60f91fcf83a0ca4df96b814b2b4e3401c92a42bdeb5465cd1d70a860cf"],
      [sewer, "ec8c8e77b94ca07532525c7147245e02d3f4a9cd73b469a57f452ea12890bfe8"],
    ] as const) {
      const hash = createHash("sha256");
      for (const profile of sdMockProfiles(key)) hash.update(JSON.stringify([profile, sdGradePool(banks[key]!, profile)]));
      expect(hash.digest("hex"), key).toBe(expected);
    }
  });
});

describe("Signed South Dakota grading", () => {
  it.each(formats)("binds $key $grade and counts the right answers at both cutoffs", async ({ key, grade }) => {
    const rpc = learner(), input = { ...scope(key, grade), ...await rpc.identity() };
    const pond = grade === "SP";
    const count = pond ? 50 : 110, scored = pond ? 50 : 100, required = pond ? 35 : 70;
    const profile = sdMockProfile(key, grade)!;
    const pool = sdGradePool(banks[key]!, profile);
    const opened = await rpc.open({ key, version: VERSION, owner: input.owner });
    expect(opened.sdMockVersion).toBe(sdMockVersion);
    expect(opened.practice.every(q => !pool.some(r => r.id === q.id))).toBe(true);
    // A completed submission in a second isolated test worker supplies a
    // reproducible placement fixture without exposing the active scoring mask.
    const worker = createSignedMock({
      version: VERSION, issuer: "echelon:private:" + key + ":" + sdMockVersion + ":" + grade,
      type: "echelon-wastewater+jwt", questions: count, unscored: count - scored,
      poolSize: pool.length, seconds: 10800, passPercent: 70,
      areas: profile.topics.map(topic => topic.area), data: () => ({ mock: pool }), prompt,
      selectFromShuffled: order => selectScoredByTopic(profile, pool, order),
      portablePractice: owner => owner.startsWith("ww-"),
    });
    for (const target of [required - 1, required]) {
      const form = await rpc.start(input);
      expect(form.items).toHaveLength(count);
      expect(new Set(form.items.map(q => q.id)).size).toBe(count);
      expect(form.items.every(q => Object.keys(q).sort().join() === "area,id,options,stem,topic")).toBe(true);
      expect(Object.keys(decodeJwt(form.ticket)).sort()).toEqual(["aud", "deadline", "exp", "iat", "iss", "jti", "order", "sub", "v"]);
      expect(form.deadline - form.issuedAt).toBe(10800000);
      vi.advanceTimersByTime(60000);
      const request = { ...input, ticket: form.ticket };
      expect(await rpc.resume(request)).toEqual({ ...form, serverNow: Date.now() });
      await expect(rpc.finish({ ...request, answers: blank(100) })).rejects.toMatchObject(invalid);
      const baseline = await worker.finishMock(input.owner, form.ticket, blank(count));
      if (baseline.status !== "submitted") throw new Error("Expected a review");
      expect(baseline).toMatchObject({ correct: 0, total: scored, unanswered: scored });
      let n = 0;
      const answers = baseline.items.map(q => {
        const right = q.unscored ? target < required : n++ < target;
        return right ? q.key : null;
      });
      const report = await rpc.finish({ ...request, answers });
      if (report.status !== "submitted") throw new Error("Expected a review");
      expect(report).toMatchObject({ total: scored, correct: target, unanswered: scored - target, passed: target === required });
      expect(report.items.filter(q => q.unscored)).toHaveLength(count - scored);
      expect(report.items.filter(q => q.unscored && q.key === q.selected)).toHaveLength(target < required ? count - scored : 0);
      expect(report.breakdown.map(part => [part.area, part.total])).toEqual(profile.topics.map(t => [t.area, t.count]));
      expect(await rpc.review({ ...input, ticket: report.ticket })).toEqual(report);
      expect(await worker.readReview(input.owner, report.ticket)).toEqual(report);
      await expect(rpc.finish({ ...request, answers: blank(count) })).rejects.toMatchObject({ code: "CONFLICT" });
    }
  });

  it("rejects foreign and conflicting selectors and never reinterprets old general forms", async () => {
    const rpc = learner(), owner = await rpc.identity();
    const selected = { ...owner, ...scope(plant, "I") };
    const base = { ...owner, key: plant, version: VERSION } as const;
    for (const bad of [scope(sewer, "SP"), scope("us-ww-ma-treatment", "I"), scope(plant, "1"), scope(plant, "i"),
      { ...selected, treatmentMock: { grade: "1", version: treatmentMockVersion } as const },
      { ...selected, nyMock: { grade: "1", version: nyMockVersion } as const },
      { ...selected, sdMock: { ...selected.sdMock, questions: 100 } },
      { ...selected, sdMock: { grade: "I", version: "old" as typeof sdMockVersion } }]) {
      await expect(rpc.start({ ...bad, ...owner })).rejects.toMatchObject(invalid);
    }
    const general = await rpc.start(base);
    expect(general.items).toHaveLength(100);
    await expect(rpc.resume({ ...selected, ticket: general.ticket })).rejects.toMatchObject(invalid);
    const form = await rpc.start(selected);
    for (const bad of [base, scope(plant, "II"), scope(sewer, "I"), scope(plant, "all")])
      await expect(rpc.resume({ ...bad, ...owner, ticket: form.ticket })).rejects.toMatchObject(invalid);
    vi.setSystemTime(form.deadline);
    expect(await rpc.finish({ ...selected, ticket: form.ticket, answers: blank(110) })).toEqual({ status: "expired" });
  });

  it("enforces the correct stream pass for start, review and tutor and isolates pond content", async () => {
    const rpc = learner(), owner = await rpc.identity();
    const treatment = { ...owner, ...scope(plant, "SP") };
    const collection = { ...owner, ...scope(sewer, "I") };
    const pass = vi.mocked(access.hasWastewaterPass);
    pass.mockImplementation(async (_, key) => key === "us-ww-treatment");
    await expect(rpc.start(collection)).rejects.toMatchObject({ code: "FORBIDDEN" });
    const { ticket, items } = await rpc.start(treatment);
    const id = items[0]!.id;
    const messages = [{ role: "user" as const, content: "Please explain this item." }];
    const reference = { kind: "review" as const, receipt: ticket, id };
    await expect(rpc.practiceAnswer({ ...treatment, id, choice: 1 })).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(rpc.tutor({ ...treatment, reference, messages })).rejects.toMatchObject(invalid);
    const report = await rpc.finish({ ...treatment, ticket, answers: blank(50) });
    if (report.status !== "submitted") throw new Error("Expected a review");
    reference.receipt = report.ticket;
    await expect(rpc.tutor({ ...treatment, reference, messages })).resolves.toMatchObject({ reply: "Practice feedback" });
    await expect(rpc.review({ ...owner, ...scope(plant, "I"), ticket: report.ticket })).rejects.toMatchObject(invalid);
    pass.mockResolvedValue(false);
    await expect(rpc.review({ ...treatment, ticket: report.ticket })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(rpc.tutor({ ...treatment, reference, messages })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

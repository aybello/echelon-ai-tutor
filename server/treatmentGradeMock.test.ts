import { createHash } from "node:crypto";
import { decodeJwt } from "jose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { treatmentMockProfile, treatmentMockProfiles, treatmentMockVersion } from "../shared/treatmentGradeMock";
import { outlineMockProfiles, outlineMockProfile, outlineMockVersion } from "../shared/outlineGradeMock";
import { outlineGradePool, selectOutlineGrade } from "./wastewaterCourses/outlineGradeMock";
import { nyMockVersion } from "../shared/nyExamPrep";
import type { TrpcContext } from "./_core/context";
import { wastewaterCourseRouter } from "./routers/wastewaterCourseRouter";
import { executeTutorTurn } from "./tutorTurn";
import * as access from "./wastewaterCourses/access";
import { banks, prompt, validateWastewaterGrades, VERSION } from "./wastewaterCourses/banks";
import { selectScoredByTopic, treatmentGradePool } from "./wastewaterCourses/treatmentGradeMock";

vi.mock("./tutorTurn", () => ({ executeTutorTurn: vi.fn(async () => ({ reply: "Teaching example" })) }));

const ma = "us-ww-ma-treatment", md = "us-ww-md-treatment", tn = "us-ww-tn-treatment";
const wy = "us-ww-wy-treatment", sewer = "us-ww-wy-collection";
const general = (key: string) => ({ owner: "4", key, version: VERSION } as const);
const graded = (key: string, grade: string) => ({
  ...general(key), treatmentMock: { grade, version: treatmentMockVersion },
} as const);
const outlined = (key: string, grade: string) => ({
  ...general(key), outlineMock: { grade, version: outlineMockVersion },
} as const);
const formats = [
  { key: ma, grade: "1", questions: 50, percent: 66, required: 33, reserve: 86 },
  { key: ma, grade: "2", questions: 50, percent: 66, required: 33, reserve: 86 },
  { key: ma, grade: "3", questions: 100, percent: 65, required: 65, reserve: 122 },
  { key: ma, grade: "4", questions: 100, percent: 65, required: 65, reserve: 122 },
  { key: ma, grade: "5C", questions: 100, percent: 65, required: 65, reserve: 144 },
  { key: ma, grade: "6C", questions: 100, percent: 70, required: 70, reserve: 144 },
  { key: md, grade: "5A", questions: 125, percent: 69.5, required: 87, reserve: 172 },
];
const answers = (count: number) => Array<number | null>(count).fill(null);
const messages = [{ role: "user" as const, content: "Explain this item." }];
const badRequest = { code: "BAD_REQUEST" };
function reviewer(id = 4) {
  return wastewaterCourseRouter.createCaller({ user: { id, role: "admin" }, res: { setHeader: vi.fn() } } as unknown as TrpcContext);
}

beforeEach(() => {
  vi.stubEnv("JWT_SECRET", "synthetic-water-test-key-for-local-validation");
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-20T00:00:00Z"));
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("Massachusetts and Maryland treatment outlines", () => {
  it("offers exactly six Massachusetts and one Maryland treatment forms", () => {
    const available = Object.keys(banks).flatMap(key => treatmentMockProfiles(key).map(profile => [key, profile.grade]));
    expect(available.sort()).toEqual(formats.map(({ key, grade }) => [key, grade]).sort());
    expect(treatmentMockProfile(ma)).toBeUndefined();
    expect(treatmentMockProfile(md, "5a")).toBeUndefined();
  });

  it.each(formats)("draws distinct, complete reserved forms for $key grade $grade", ({ key, grade, questions, percent, reserve }) => {
    const profile = treatmentMockProfile(key, grade)!;
    expect(profile).toMatchObject({ key, grade, questions, passPercent: percent, durationMinutes: 180 });
    const bank = banks[key]!;
    const pool = treatmentGradePool(bank, profile);
    expect(pool).toHaveLength(reserve);
    validateWastewaterGrades({ ...bank, mock: pool });
    expect(pool.some(row => bank.practice.some(q => q.id === row.id))).toBe(false);
    for (const topic of profile.topics) {
      expect(pool.filter(item => item.area === topic.area).length).toBeGreaterThan(topic.count);
    }
    if (key === ma) {
      expect(pool.some(q => q.id.match(/\.local\.mock\.[12]$/))).toBe(false);
      expect(pool.some(q => q.area === "Industrial pretreatment")).toBe(grade.endsWith("C"));
      if (questions === 50) {
        expect(pool.some(q => q.difficulty === "h" || q.area === "Nutrients and filtration"
          || /\.(control|biological)\.mock\.6$/.test(q.id))).toBe(false);
      }
    } else {
      expect(profile.topics.map(t => t.count)).toEqual([1,2,6,2,1,2,3,3,5,4,1,1,10,2,2,2,3,6,26,7,1,12,1,22]);
      profile.topics.forEach(({ area }, i) => {
        const math = [4, 6, 12, 14, 20, 23].includes(i + 1);
        expect(pool.filter(q => q.area === area).every(q => !!q.calculation === math)).toBe(true);
      });
    }
    const variants = new Set<string>();
    for (const offset of [0, 1, 7, 12, 27]) {
      const order = pool.map((_, i) => (i + offset) % pool.length);
      const indices = selectScoredByTopic(profile, pool, order);
      expect(new Set(indices).size).toBe(questions);
      const form = indices.map(i => pool[i]!);
      for (const { area, count } of profile.topics) expect(form.filter(q => q.area === area)).toHaveLength(count);
      if (key === md) expect(form.filter(q => q.calculation)).toHaveLength(15);
      variants.add(indices.sort((a, b) => a - b).join(","));
    }
    expect(variants.size).toBeGreaterThan(1);
  });

  it("rejects the wrong bank, repetitions, practice rows and missing categories", () => {
    const profile = treatmentMockProfile(md, "5A")!;
    expect(() => treatmentGradePool(banks[ma]!, profile)).toThrow();
    const pool = treatmentGradePool(banks[md]!, profile);
    const select = (rows: typeof pool) => selectScoredByTopic(profile, rows, rows.map((_, i) => i));
    expect(() => select(pool.filter(q => q.area !== profile.topics[0]!.area))).toThrow();
    expect(() => select([...pool, { ...pool[0]!, id: "copy", stem: " " + pool[0]!.stem.toUpperCase() }])).toThrow();
    expect(() => select([{ ...pool[0]!, pool: "practice" }, ...pool.slice(1)])).toThrow();
    expect(() => selectScoredByTopic(profile, pool, pool.map(() => 0))).toThrow();
  });

  it("pins the reserve order, keys and outlines used by signed drafts and reviews", () => {
    expect(treatmentMockVersion).toBe("treatment-grades-2026-12-v1");
    for (const [key, expected] of [
      [ma, "4c70b78eab5584cce62a48e535bea13a51fa5c5abe9852721c3e7182efd72e84"],
      [md, "36cc0ed6c2e04311c0d91028d211852f8af976b1db2183d1e4afc5da5b40f825"],
    ] as const) {
      const hash = createHash("sha256");
      for (const profile of treatmentMockProfiles(key)) {
        hash.update(JSON.stringify([profile, treatmentGradePool(banks[key]!, profile)]));
      }
      expect(hash.digest("hex"), key).toBe(expected);
    }
  });
});

describe("Independent wastewater outlines", () => {
  it("pins the grade order and reserved source identities for each edition", () => {
    expect(outlineMockVersion).toBe("ww-outlines-2026-12-v1");
    const regional = ["ct", "ma", "me", "ri"].map(code => "us-ww-" + code + "-collection");
    expect(Object.keys(banks).filter(key => outlineMockProfiles(key).length).sort()).toEqual([...regional, tn, sewer, wy]);
    for (const [key, expected] of [
      [tn, "7bf572ed036afc2abf1a76415d2dd74406341c69ca0c4cd2393a3910d9db9c35"],
      [wy, "e545675dadfe17081584f29d6daba4dc7dfa86372854b9c8b80a798428533832"],
      [sewer, "ba607ff9a45f49e5da5bc60f40b55db86199b2056d1853fe50683e422e11fb22"],
      ["us-ww-ct-collection", "c5671bb28326854e015e5dc065fb35cac8f2ed62e2f74c086d4e8e612e1705e9"],
      ["us-ww-ma-collection", "82191c00f269ce7bd4f657b18b072481613ab8e9dbd743e1022ce98e6fb2c943"],
      ["us-ww-me-collection", "51bf564da4cd2a33381fb59ddacbad09bf0f3be92d0e8a569b4fe7c9bfea8a28"],
      ["us-ww-ri-collection", "f765c745638e504280bfc785f3629b98b91d3c709f9de955122818f967cd3ad2"],
    ] as const) {
      const hash = createHash("sha256");
      for (const profile of outlineMockProfiles(key))
        hash.update(JSON.stringify([profile, outlineGradePool(banks[key]!, profile)]));
      expect(hash.digest("hex"), key).toBe(expected);
    }
  });

  it.each(["ct", "ma", "me", "ri"])("uses only the voluntary NEWEA collection weights in %s", async state => {
    const key = "us-ww-" + state + "-collection";
    const rpc = reviewer();
    const profiles = outlineMockProfiles(key);
    expect(profiles.map(p => p.grade)).toEqual(["I", "II", "III", "IV"]);
    expect(profiles.map(p => p.topics.map(t => t.count))).toEqual([
      [28, 20, 14, 19, 19], [21, 22, 15, 26, 16], [23, 18, 15, 23, 20], [19, 21, 18, 16, 26],
    ]);
    for (const profile of profiles) {
      const scope = outlined(key, profile.grade);
      const pool = outlineGradePool(banks[key]!, profile);
      validateWastewaterGrades({ ...banks[key]!, mock: pool });
      const byId = new Map(pool.map(q => [q.id, q]));
      for (const n of [69, 70]) {
        const attempt = await rpc.start(scope);
        expect(attempt.items).toHaveLength(100);
        const report = await rpc.finish({ ...scope, ticket: attempt.ticket,
          answers: attempt.items.map((q, i) => i < n ? byId.get(q.id)!.key : null) });
        if (report.status !== "submitted") throw new Error("Expected a submitted report");
        expect(report).toMatchObject({ correct: n, total: 100, passed: n >= 70 });
        expect(report.items.some(q => q.unscored)).toBe(false);
        const delta = report.breakdown.map((t, i) => t.total - profile.topics[i]!.count);
        expect(delta.sort()).toEqual([0, 0, 0, 0, profile.grade === "III" ? 1 : 0]);
      }
    }
  });

  it.each([
    { key: tn, grade: "I", counts: [39, 38, 10, 13], math: [0, 9, 1, 0] },
    { key: tn, grade: "II", counts: [37, 40, 10, 13], math: [2, 6, 3, 1] },
    { key: tn, grade: "III", counts: [30, 40, 15, 15], math: [4, 5, 4, 1] },
    { key: tn, grade: "IV", counts: [28, 42, 15, 15], math: [7, 4, 0, 5] },
    { key: wy, grade: "1", counts: [10, 25, 25, 30, 10], math: 10 },
    { key: wy, grade: "2", counts: [15, 20, 25, 30, 10], math: 12 },
    { key: wy, grade: "3", counts: [15, 20, 25, 30, 10], math: 15 },
    { key: wy, grade: "4", counts: [20, 15, 20, 35, 10], math: 18 },
    { key: sewer, grade: "1", counts: [28, 20, 18, 18, 16], math: 8 },
    { key: sewer, grade: "2", counts: [23, 23, 15, 15, 24], math: 10 },
  ])("honors $key $grade scored quotas and calculations", async ({ key, grade, counts, math }) => {
    const profile = outlineMockProfile(key, grade)!;
    const bank = banks[key]!;
    const pool = outlineGradePool(bank, profile);
    expect(pool).toHaveLength(key === tn ? 188 : key === wy ? 189 : 157);
    validateWastewaterGrades({ ...bank, mock: pool });
    expect(pool.some(row => /\.local\.|\bny\.|us-ww-ny-/.test(row.id))).toBe(false);
    const byId = new Map(pool.map(row => [row.id, row]));
    const rpc = reviewer();
    const scope = outlined(key, grade);
    expect((await rpc.open(general(key))).outlineMockVersion).toBe(outlineMockVersion);
    const form = await rpc.start(scope);
    expect(form.items).toHaveLength(110);
    expect(form.deadline - form.issuedAt).toBe(180 * 60_000);
    expect(form.items).toEqual(form.items.map(item => prompt(byId.get(item.id)!)));
    expect(await rpc.resume({ ...scope, ticket: form.ticket })).toEqual(form);
    const report = await rpc.finish({ ...scope, ticket: form.ticket, answers: form.items.map(q => byId.get(q.id)!.key) });
    if (report.status !== "submitted") throw new Error("Expected a submitted report");
    expect(report).toMatchObject({ total: 100, correct: 100, passed: true });
    expect(report.breakdown.map(t => t.total)).toEqual(counts);
    expect(report.items.filter(q => q.unscored)).toHaveLength(10);
    const split = report.breakdown.map(({ area }) => report.items.filter(q =>
      !q.unscored && q.area === area && byId.get(q.id)!.calculation).length);
    expect(typeof math === "number" ? split.reduce((a, b) => a + b, 0) : split).toEqual(math);
    for (const offset of [0, 32, 97, 121, 151]) {
      const indices = selectOutlineGrade(profile, pool, pool.map((_, i) => (i + offset) % pool.length));
      expect(indices.filter(i => pool[i]!.calculation)).toHaveLength(profile.math!);
      expect(profile.topics.map(t => indices.filter(i => pool[i]!.area === t.area).length)).toEqual(counts);
    }
    expect(await rpc.review({ ...scope, ticket: report.ticket })).toEqual(report);
    const wrong = outlined(key, grade === "I" ? "II" : grade === "1" ? "2" : key === tn ? "I" : "1");
    await expect(rpc.review({ ...wrong, ticket: report.ticket })).rejects.toMatchObject(badRequest);
  });

  it("rejects unsupported grades, mismatched reserves and short calculation pools", async () => {
    const rpc = reviewer();
    expect((await rpc.start(general(tn))).items).toHaveLength(100);
    for (const grade of ["BNS", "1A", "I-SP", "5A", "V"]) {
      await expect(rpc.start(outlined(tn, grade))).rejects.toMatchObject(badRequest);
    }
    await expect(rpc.start(outlined(sewer, "3"))).rejects.toMatchObject(badRequest);
    await expect(rpc.start(outlined(wy, "I"))).rejects.toMatchObject(badRequest);
    await expect(rpc.start({ ...outlined(tn, "II"), ...graded(tn, "II") })).rejects.toMatchObject(badRequest);
    const profile = outlineMockProfile(tn, "IV")!;
    expect(() => outlineGradePool(banks[ma]!, profile)).toThrow();
    const pool = outlineGradePool(banks[tn]!, profile).filter(q => q.area !== "Equipment" || !q.calculation);
    expect(() => selectOutlineGrade(profile, pool, pool.map((_, i) => i))).toThrow(/Incomplete/);
  });
});

describe("Signed treatment grade attempts", () => {
  it.each(formats)("resumes, grades at the exact cutoff and restores $key grade $grade", async ({ key, grade, questions, required }) => {
    const rpc = reviewer(), scope = graded(key, grade);
    const profile = treatmentMockProfile(key, grade)!;
    const pool = treatmentGradePool(banks[key]!, profile);
    const lookup = new Map(pool.map(row => [row.id, row]));
    const opened = await rpc.open(general(key));
    expect(opened.treatmentMockVersion).toBe(treatmentMockVersion);
    expect(opened.nyMockVersion).toBeUndefined();
    expect(opened.practice.every(q => !lookup.has(q.id))).toBe(true);
    for (const correct of [required - 1, required]) {
      const form = await rpc.start(scope);
      expect(form.items).toHaveLength(questions);
      expect(form.deadline - form.issuedAt).toBe(180 * 60_000);
      expect(form.items).toEqual(form.items.map(item => prompt(lookup.get(item.id)!)));
      const claims = decodeJwt(form.ticket);
      expect(claims).not.toHaveProperty("answers");
      expect(claims).not.toHaveProperty("key");
      expect(await rpc.resume({ ...scope, ticket: form.ticket })).toEqual(form);
      const picks = form.items.map((item, i) => i < correct ? lookup.get(item.id)!.key : null);
      const report = await rpc.finish({ ...scope, ticket: form.ticket, answers: picks });
      if (report.status !== "submitted") throw new Error("Expected a submitted report");
      expect(report).toMatchObject({ total: questions, unanswered: questions - correct, correct, passed: correct >= required });
      expect(report.breakdown.map(({ area, total }) => ({ area, count: total }))).toEqual(profile.topics);
      expect(report.items.some(q => q.unscored)).toBe(false);
      expect(await rpc.review({ ...scope, ticket: report.ticket })).toEqual(report);
      await expect(rpc.finish({ ...scope, ticket: form.ticket, answers: answers(questions) })).rejects.toMatchObject({ code: "CONFLICT" });
    }
  });

  it("requires an exact grade, course and version and rejects mixed mock selectors", async () => {
    const rpc = reviewer();
    const scope = graded(ma, "1");
    const ny = { grade: "1", version: nyMockVersion } as const;
    for (const input of [graded(ma, "5A"), graded(md, "1"), graded(ma, "01"), graded(ma, "5c"),
      graded(md, "5a"), graded("us-ww-ny-treatment", "1"), graded("us-ww-ma-collection", "1"),
      { ...scope, nyMock: ny }, { ...scope, treatmentMock: { ...scope.treatmentMock, count: 10 } }]) {
      await expect(rpc.start(input)).rejects.toMatchObject(badRequest);
    }
    await expect(rpc.start({ ...scope, treatmentMock: { grade: "1", version: "stale" as typeof treatmentMockVersion } }))
      .rejects.toMatchObject(badRequest);
    expect((await rpc.open(general("us-ww-ny-treatment"))).treatmentMockVersion).toBeUndefined();
    expect((await rpc.open(general("us-ww-ma-collection"))).treatmentMockVersion).toBeUndefined();
  });

  it.each([ma, md])("keeps the existing 100-question general course independent for %s", async key => {
    const rpc = reviewer(), original = general(key), scope = graded(key, key === ma ? "3" : "5A");
    const form = await rpc.start(original);
    expect(form.items).toHaveLength(100);
    await expect(rpc.resume({ ...scope, ticket: form.ticket })).rejects.toMatchObject(badRequest);
    const request = { ...original, ticket: form.ticket };
    for (const count of [50, 99, 101, 110, 125]) {
      await expect(rpc.finish({ ...request, answers: answers(count) })).rejects.toMatchObject(badRequest);
    }
    const report = await rpc.finish({ ...request, answers: answers(100) });
    expect(report).toMatchObject({ status: "submitted", total: 100 });
    const grade = await rpc.start(scope);
    await expect(rpc.resume({ ...original, ticket: grade.ticket })).rejects.toMatchObject(badRequest);
    await expect(rpc.finish({ ...scope, ticket: grade.ticket, answers: answers(110) })).rejects.toMatchObject(badRequest);
    vi.setSystemTime(grade.deadline);
    expect(await rpc.finish({ ...scope, ticket: grade.ticket, answers: answers(grade.items.length) })).toEqual({ status: "expired" });
  });

  it("binds same-length attempts, reviews and tutor explanations to one owner and grade", async () => {
    const rpc = reviewer(), scope = graded(ma, "1"), wrong = graded(ma, "2");
    const { ticket, items } = await rpc.start(scope);
    const id = items[0]!.id;
    const reference = { kind: "review" as const, id, receipt: ticket };
    await expect(rpc.practiceAnswer({ ...scope, id, choice: 1 })).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(rpc.tutor({ ...scope, reference, messages })).rejects.toMatchObject(badRequest);
    await expect(rpc.resume({ ...wrong, ticket })).rejects.toMatchObject(badRequest);
    await expect(reviewer(6).resume({ ...scope, owner: "6", ticket })).rejects.toMatchObject(badRequest);
    await expect(rpc.finish({ ...wrong, ticket, answers: answers(50) })).rejects.toMatchObject(badRequest);
    await expect(rpc.finish({ ...scope, ticket, answers: answers(51) })).rejects.toMatchObject(badRequest);
    const report = await rpc.finish({ ...scope, ticket, answers: answers(50) });
    if (report.status !== "submitted") throw new Error("Expected a submitted report");
    reference.receipt = report.ticket;
    await expect(rpc.review({ ...wrong, ticket: report.ticket })).rejects.toMatchObject(badRequest);
    await expect(rpc.tutor({ ...wrong, reference, messages })).rejects.toMatchObject(badRequest);
    await expect(rpc.tutor({ ...scope, reference, messages })).resolves.toMatchObject({ reply: "Teaching example" });
    expect(executeTutorTurn).toHaveBeenCalledTimes(1);
    expect(vi.mocked(executeTutorTurn).mock.calls[0]![0].systemPrompt).toContain("Municipal Grade 1 practice");
  });

  it("rechecks the exact stream pass for a Maryland learner, including on paid review and tutor requests", async () => {
    const studentEmail = "learner@example.test", setHeader = vi.fn();
    const pass = vi.spyOn(access, "hasWastewaterPass").mockImplementation(async (identity, product) =>
      identity?.type === "otp" && identity.email === studentEmail && product === "us-ww-treatment");
    const rpc = wastewaterCourseRouter.createCaller({ user: null, studentEmail, res: { setHeader } } as unknown as TrpcContext);
    const scope = { ...graded(md, "5A"), ...await rpc.identity() };
    const form = await rpc.start(scope);
    expect(setHeader).toHaveBeenCalledWith("Cache-Control", "private, no-store");
    expect(JSON.stringify(decodeJwt(form.ticket))).not.toContain(studentEmail);
    const request = { ...scope, ticket: form.ticket, answers: answers(125) };
    const report = await rpc.finish(request);
    if (report.status !== "submitted") throw new Error("Expected a submitted report");
    const reference = { kind: "review" as const, receipt: report.ticket, id: form.items[0]!.id };
    await rpc.tutor({ ...scope, reference, messages });
    expect(vi.mocked(executeTutorTurn).mock.calls[0]![0].systemPrompt).toContain("Class 5A practice");
    expect(vi.mocked(executeTutorTurn).mock.calls[0]![0].quotaOptions).toMatchObject({ usage: { productKey: "us-ww-treatment" } });
    pass.mockResolvedValue(false);
    const forbidden = { code: "FORBIDDEN" };
    await expect(rpc.start(scope)).rejects.toMatchObject(forbidden);
    await expect(rpc.resume({ ...scope, ticket: form.ticket })).rejects.toMatchObject(forbidden);
    await expect(rpc.finish(request)).rejects.toMatchObject(forbidden);
    await expect(rpc.review({ ...scope, ticket: report.ticket })).rejects.toMatchObject(forbidden);
    await expect(rpc.tutor({ ...scope, reference, messages })).rejects.toMatchObject(forbidden);
    expect(executeTutorTurn).toHaveBeenCalledTimes(1);
  });
});

import { readFileSync } from "node:fs";
import { afterAll, beforeAll, expect, it } from "vitest";
import { US_STATE_CONFIGS, usCatalogueCourses } from "../shared/usExamRouting";
import { ENV } from "./_core/env";
import { issuedMockQuestions, issueMockSession, mockSpecification, verifyMockSession } from "./mockExamSession";
import { neweaGradeOneDraw } from "./neweaGradeOne";

const original = ENV.cookieSecret;
beforeAll(() => { ENV.cookieSecret = "synthetic-newea-exam-test"; });
afterAll(() => { ENV.cookieSecret = original; });

const key = "newea-collection-grade-1";
type Raw = {
  questionNum: number; module: string; question: string; options: string[];
  explanation: string; correctIndex: number; isCalc: string; steps?: string;
};
function bank(expanded = false) {
  const base = "content/us-banks" + (expanded ? "-v2/" : "/") + key + "/";
  const { file } = JSON.parse(readFileSync(base + "manifest.json", "utf8"));
  const rows: Raw[] = JSON.parse(readFileSync(base + file, "utf8"));
  return rows.map(q => ({ ...q, id: q.questionNum }));
}
const pool = bank();
const topics = [
  "Equipment operation, evaluation and maintenance",
  "Collection system operation, maintenance and restoration",
  "Lift station operation and maintenance",
  "Collection system monitoring, evaluation and adjustment",
  "Applied math",
  "Safety and administrative procedures",
];
const counts = (draw: typeof pool) => topics.map(topic => draw.filter(q => q.module === topic).length);

it("keeps the dedicated Grade I bank on its own catalogue route", () => {
  const courses = (state: "NH" | "VT") => usCatalogueCourses(US_STATE_CONFIGS[state], "wastewater-collection").map(c => c.courseKey);
  expect(courses("NH")).toContain(key);
  expect(courses("VT")).not.toContain(key);
  expect(courses("VT")).toContain("vt-wastewater-collection");
  for (const other of ["vt-wastewater-collection", "us-ww-ct-collection", "newea-collection-grade-2"]) {
    expect(neweaGradeOneDraw(other, pool, 100)).toBeUndefined();
  }
});

it.each([false, true])("draws Grade I percentages with a single combined last category, expansion %s", expanded => {
  const pool = bank(expanded);
  let seed = 341;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const math = new Set<number>();
  expect(counts(pool)).toEqual(expanded ? [134, 95, 72, 95, 57, 47] : [70, 50, 35, 47, 22, 26]);
  for (let i = 0; i < 50; i++) {
    const selected = neweaGradeOneDraw(key, pool, 100, random)!.selected!;
    expect(new Set(selected.map(q => q.id)).size).toBe(100);
    expect(new Set(selected.map(q => q.question)).size).toBe(100);
    const [equipment, sewer, lift, monitoring, applied, safety] = counts(selected);
    expect([equipment, sewer, lift, monitoring, applied + safety]).toEqual([28, 20, 14, 19, 19]);
    math.add(applied);
  }
  expect(math.size).toBeGreaterThan(1);
});

it("preserves the entire Grade I draw in a signed, reviewable attempt", () => {
  const spec = mockSpecification(key, "NH");
  expect(spec).toMatchObject({ duration: 10800, count: 100, scoredCount: 100, passThreshold: 0.7 });
  const draw = neweaGradeOneDraw(spec.courseKey, pool, spec.count)!.selected!;
  const issuedQuestions = draw.map(q => ({
    questionNum: q.id, module: q.module, question: q.question, options: q.options,
    correctIndex: q.correctIndex, isCalc: q.isCalc === "yes", explanation: q.explanation,
    steps: q.steps ? JSON.parse(q.steps) : null, difficulty: null, topic: null, tip: null,
  }));
  const { token } = issueMockSession({ ...spec, preview: false, owner: "newea-test",
    questionNums: draw.map(q => q.id), issuedQuestions });
  const form = verifyMockSession(token, "newea-test");
  expect(issuedMockQuestions(form)).toEqual(issuedQuestions);
});

it("reports thin categories for general practice and rejects duplicate IDs or a shortened blueprint", () => {
  const thin = pool.filter(q => q.module !== topics[0] && !topics.slice(4).includes(q.module));
  expect(neweaGradeOneDraw(key, thin, 100)).toEqual({
    missing: [topics[0], "Applied math, safety and administrative procedures"], selected: null,
  });
  expect(() => neweaGradeOneDraw(key, [...pool, pool[0]], 100)).toThrow(/identity/);
  expect(() => neweaGradeOneDraw(key, pool, 10)).toThrow(/blueprint/);
});

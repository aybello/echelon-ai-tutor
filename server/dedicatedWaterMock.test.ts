import { readFileSync } from "node:fs";
import { beforeAll, afterAll, expect, it } from "vitest";
import { ENV } from "./_core/env";
import { reviewedCentralItem } from "./centralCourseReview";
import { municipalSelection } from "../shared/municipalMock";
import { dedicatedWaterDraw } from "./dedicatedWaterMock";
import { selectUtahTreatmentQuestions, utahTreatmentArea } from "./dedicatedWaterUtah";
import { issueMockSession, mockSpecification, verifyMockSession, type IssuedMockQuestion } from "./mockExamSession";
import { supplementalReviewStatus } from "./stateGradeAvailability";

const original = ENV.cookieSecret;
beforeAll(() => { ENV.cookieSecret = "synthetic-dedicated-water-test"; });
afterAll(() => { ENV.cookieSecret = original; });
const key = "ut-water-treatment";
function bank(course: string, expanded = false) {
  const base = "content/us-banks" + (expanded ? "-v2/" : "/") + course + "/";
  const { file } = JSON.parse(readFileSync(base + "manifest.json", "utf8"));
  const rows: {
    questionNum: number; module: string; question: string; options: string[];
    explanation: string; correctIndex: number; isCalc: string; steps?: string;
  }[] = JSON.parse(readFileSync(base + file, "utf8"));
  return rows.map(raw => {
    const q = reviewedCentralItem(course, raw.questionNum, raw);
    return { ...q, id: q.questionNum, isCalc: q.isCalc === "yes", steps: q.steps ? JSON.parse(q.steps) : undefined };
  });
}
let seed = 341;
const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;

const treatment = ["Source water", "Water treatment processes", "Operation and maintenance", "Laboratory procedures",
  "Regulations, administrative duties and safety"];
const distribution = ["Disinfection", "Distribution system design and hydraulics", "Equipment operation, maintenance and inspections",
  "Drinking water regulations, management and safety", "Water mains and piping", "Water quality and water source"];
const utah = ["Math", "Operation and maintenance", "Rules", "Pumps", "Chemical feed", "Safety and security"];

it.each([
  ["ca-water-treatment-t1", treatment, [25, 25, 20, 15, 15]],
  ["ca-water-treatment-t2", treatment, [25, 25, 20, 15, 15]],
  ["ca-water-treatment-t3", treatment, [20, 35, 15, 15, 15]],
  ["ca-water-treatment-t4", treatment, [15, 20, 15, 15, 35]],
  ["ca-water-distribution-d1", distribution, [15, 20, 20, 15, 20, 10]],
  ["ca-water-distribution-d2", distribution, [20, 20, 20, 10, 20, 10]],
  ["ca-water-distribution-d3", distribution, [20, 15, 25, 15, 15, 10]],
  ["ca-water-distribution-d4", distribution, [15, 10, 20, 35, 5, 15]],
  ["ca-water-distribution-d5", distribution, [10, 10, 15, 45, 5, 15]],
  ["ut-water-distribution-d1", utah, [15, 22, 19, 13, 15, 16]],
] as const)("matches every published %s topic on a complete local import", (course, topics, counts) => {
  for (const expanded of /[td]1$/.test(course) ? [false, true] : [false]) {
    const rows = bank(course, expanded);
    for (let i = 0; i < 10; i++) {
      const selected = dedicatedWaterDraw(course, rows, 100, random)!.selected!;
      expect(new Set(selected.map(q => q.id)).size).toBe(100);
      expect(topics.map(topic => selected.filter(q => q.module.toLowerCase() === topic.toLowerCase()).length)).toEqual(counts);
    }
    const thin = rows.filter(q => q.module !== topics[0]);
    expect(dedicatedWaterDraw(course, thin, 100)).toEqual({ missing: [topics[0]], selected: null });
  }
});

it("does not weight an oral exam's separate study bank or a shared course", () => {
  for (const course of ["ca-water-treatment-t5", "wpi-class4-water", "fl-water-treatment-c", key]) {
    expect(dedicatedWaterDraw(course, [], 100)).toBeUndefined();
  }
});

it.each([
  ["UT-T1", [15, 25, 15, 10, 15, 20]],
  ["UT-T2", [15, 23, 20, 14, 14, 14]],
  ["UT-T3", [15, 26, 20, 14, 15, 10]],
  ["UT-T4", [17, 25, 23, 10, 15, 10]],
] as const)("binds the %s topic mix and 3-hour deadline to a signed mock", (grade, expected) => {
  const spec = mockSpecification(key, "UT", undefined, grade);
  expect(spec).toMatchObject({ duration: 10800, count: 100, scoredCount: 100, passThreshold: 0.7, municipalGrade: grade });
  expect(municipalSelection(key, new URLSearchParams({ state: "UT", grade }))).toBe(grade);
  for (const expanded of [false, true]) {
    const rows = bank(key, expanded);
    for (let i = 0; i < 8; i++) {
      const draw = selectUtahTreatmentQuestions(grade, rows, random);
      expect(draw).toHaveLength(100);
      expect(new Set(draw.map(q => q.question)).size).toBe(100);
      const actual = draw.map(utahTreatmentArea);
      expect(utah.map(area => actual.filter(a => a === area).length)).toEqual(expected);
      expect(draw.filter(r => r.isCalc)).toHaveLength(expected[0]);
      if (!i) {
        const issuedQuestions: IssuedMockQuestion[] = draw.map(row => ({
          questionNum: row.id, module: row.module, question: row.question, options: row.options,
          correctIndex: row.correctIndex, isCalc: row.isCalc, explanation: row.explanation,
          steps: row.steps ?? null, difficulty: null, topic: null, tip: null,
        }));
        const { token } = issueMockSession({ ...spec, preview: false, owner: "water-test",
          questionNums: draw.map(q => q.id), issuedQuestions });
        const form = verifyMockSession(token, "water-test");
        expect(form.municipalGrade).toBe(grade);
        expect(form.deadline - form.startedAt).toBe(10800000);
        for (const q of issuedQuestions.filter(row => row.questionNum >= 81001)) {
          expect(supplementalReviewStatus(form, q)).toBe(true);
          expect(supplementalReviewStatus(form, { ...q, question: q.question + "?" })).toBe(false);
        }
      }
    }
  }
});

it("rejects mismatched grades, missing concepts, changed questions and collisions in the reserve", () => {
  const rows = bank(key);
  expect(municipalSelection(key, new URLSearchParams("state=CA&grade=UT-T3"))).toBe("invalid");
  expect(() => mockSpecification(key, "CA", undefined, "UT-T3")).toThrow();
  expect(() => selectUtahTreatmentQuestions("UT-T5", rows)).toThrow();
  expect(() => selectUtahTreatmentQuestions("UT-T1", rows.filter(q => q.module !== "Safety"))).toThrow();
  expect(() => selectUtahTreatmentQuestions("UT-T2", rows.map(q => ({ ...q, question: "Changed" })))).toThrow();
  expect(() => selectUtahTreatmentQuestions("UT-T2", [...rows, { ...rows[0], id: 81005 }])).toThrow();
});

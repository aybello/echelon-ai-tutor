import { expect, it } from "vitest";
import { matchedUSCourses, US_STATE_CONFIGS, usLocalExamLabel } from "@shared/usExamRouting";
import { regionalWastewaterOutline } from "@shared/usWastewaterRegionalOutline";
import { virginiaWastewater as studies } from "./virginiaWastewater";

const state = US_STATE_CONFIGS.VA;
const courses = matchedUSCourses(state, "wastewater-treatment");
const questions = Object.values(studies).flatMap(study => study.questions);

function answer(topic: string) {
  const item = questions.find(q => q.topic === topic)!;
  return item.choices[item.correct];
}

it("pairs the Virginia license with the reversed WPI class and keeps collection separate", () => {
  expect(courses.map(c => [c.courseKey, usLocalExamLabel(state, c)])).toEqual([
    ["wpi-class1-wastewater", "Class 4"], ["wpi-class2-wastewater", "Class 3"],
    ["wpi-class3-wastewater", "Class 2"], ["wpi-class4-wastewater", "Class 1"],
  ]);
  expect(Object.keys(studies).sort()).toEqual(courses.map(c => c.courseKey).sort());
  expect(matchedUSCourses(state, "wastewater-collection")).toEqual([]);
  expect(answer("Virginia exam selection")).toBe("Virginia Class 4 and WPI treatment I");
  expect(answer("Board application")).toBe("Virginia Class 2 wastewater works");
  expect(answer("License scope")).toBe("Class I treatment works");
});

it("links the Board, regulations and both exam editions on every Virginia plan", () => {
  const program = state.programs.find(entry => entry.stream === "wastewater-treatment")!;
  for (const course of courses) {
    const study = studies[course.courseKey];
    expect(study.scope).toContain(usLocalExamLabel(state, course));
    expect(study.scope).toContain("WPI treatment Class " + ["I", "II", "III", "IV"][course.classLevel - 1]);
    expect(regionalWastewaterOutline("VA", course.courseKey)?.edition).toContain("2025");
    expect(study.advice).toMatch(/2019 and 2025.*Confirm your exam edition before buying/);
    expect(study.sources.map(s => new URL(s.url).hostname)).toEqual([
      "www.dpor.virginia.gov", "law.lis.virginia.gov", "www.gowpi.org",
    ]);
    expect(program.sources.map(s => s.url)).toEqual(expect.arrayContaining(study.sources.map(s => s.url)));
    expect(study.notes).toHaveLength(2);
    expect(study.questions).toHaveLength(3);
  }
});

it("provides 12 independent Virginia questions with four usable choices", () => {
  expect(new Set(questions.map(q => q.prompt)).size).toBe(12);
  for (const q of questions) {
    expect(q.topic.trim()).toBeTruthy();
    expect(new Set(q.choices.map(c => c.trim().toLowerCase())).size).toBe(4);
    expect(q.choices[q.correct].trim()).toBeTruthy();
    expect(q.explanation.length).toBeGreaterThan(70);
  }
});

it("checks screen head, flow weighting, daily nitrogen and emergency reserves", () => {
  expect(answer("Screen levels")).toBe((102.5 - 101.75) * 12 + " in");
  expect(answer("Composite concentration")).toBe((300000 * 12 + 100000 * 32) / 400000 + " mg/L");
  expect(answer("Sampler setup")).toBe("Why eight expected draws are missing");
  expect(answer("Daily nitrogen load")).toBe("It rose by " + Math.round((3 * 5 - 2 * 6) * 8.34) + " lb.");
  const gap = (9 - 6) * 1000000 * 4 / 24 - (650000 - 200000);
  expect(answer("Maintenance storage")).toBe(gap.toLocaleString("en-US") + " gallons short");
});

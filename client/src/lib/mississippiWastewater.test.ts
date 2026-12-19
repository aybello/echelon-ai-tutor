import { expect, it } from "vitest";
import { independentUSPracticeCourses, matchedUSCourses, US_STATE_CONFIGS, usLocalExamLabel } from "@shared/usExamRouting";
import { regionalWastewaterOutline } from "@shared/usWastewaterRegionalOutline";
import { wastewaterLesson } from "./usWastewaterLesson";
import { mississippiWastewater as studies } from "./mississippiWastewater";

const state = US_STATE_CONFIGS.MS;
const courses = matchedUSCourses(state, "wastewater-treatment");
const treatment = state.programs.find(p => p.stream === "wastewater-treatment")!;
const questions = Object.values(studies).flatMap(study => study.questions);

function answer(topic: string) {
  const item = questions.find(q => q.topic === topic)!;
  return item.choices[item.correct];
}

it("matches all four MDEQ treatment guides to their own course and excludes voluntary collection", () => {
  expect(Object.keys(studies).sort()).toEqual(courses.map(c => c.courseKey).sort());
  expect(courses.map(c => usLocalExamLabel(state, c))).toEqual(["Class I", "Class II", "Class III", "Class IV"]);
  expect(matchedUSCourses(state, "wastewater-collection")).toEqual([]);
  for (const course of courses) {
    const label = usLocalExamLabel(state, course)!;
    const study = studies[course.courseKey];
    const guide = regionalWastewaterOutline("MS", course.courseKey)!;
    const pdf = "Wastewater-Treatment-" + label.replace(" ", "-") + "-NTKC.pdf";
    expect(treatment.sources.some(s => s.url.endsWith("/" + pdf))).toBe(true);
    expect(guide.edition).toContain("2025");
    expect(guide.calculations).toBe([10, 12, 14, 16][course.classLevel - 1]);
    expect(study.scope).toContain("Mississippi " + label);
    expect(study.sources.map(s => s.url)).toEqual(expect.arrayContaining([
      treatment.authorityUrl, treatment.authorityUrl + "wastewater-exams/",
    ]));
    expect(study.sources.every(s => new URL(s.url).origin === "https://www.mdeq.ms.gov")).toBe(true);
    expect(study.notes).toHaveLength(2);
    expect(study.questions).toHaveLength(3);
  }
});

it("keeps the two independent Mississippi banks distinct from matched WPI courses", () => {
  const independent = independentUSPracticeCourses(state).filter(c => c.track.startsWith("wastewater-"));
  expect(independent.map(c => c.courseKey).sort()).toEqual(["ms-wastewater-collection", "ms-wastewater-treatment"]);
  for (const course of independent) {
    expect(studies[course.courseKey]).toBeUndefined();
    expect(usLocalExamLabel(state, course)).toBeUndefined();
    expect(wastewaterLesson(state, course)).toBeUndefined();
    expect(regionalWastewaterOutline("MS", course.courseKey)).toBeUndefined();
  }
});

it("separates treatment and collection, covers the Class II prerequisite and preserves the capacity boundary", () => {
  expect(studies["wpi-class1-wastewater"].scope).toContain("voluntary collection");
  for (const key of ["wpi-class3-wastewater", "wpi-class4-wastewater"]) {
    expect(studies[key].advice).toMatch(/passing (the )?Class II.*before/);
  }
  expect(answer("Exam sequence")).toBe("Passing treatment Class II");
  expect(answer("Process and capacity")).toBe("The trickling filter plant only");
  expect(answer("Classification boundary")).toBe("Only the trickling filter plant");
});

it("provides 12 independent Mississippi questions with four usable choices", () => {
  expect(new Set(questions.map(q => q.prompt)).size).toBe(12);
  for (const q of questions) {
    expect(q.topic.trim()).toBeTruthy();
    expect(new Set(q.choices.map(c => c.trim().toLowerCase())).size).toBe(4);
    expect(q.choices[q.correct].trim()).toBeTruthy();
    expect(q.explanation.length).toBeGreaterThan(70);
  }
});

it("accounts for sludge volume, recirculation, flow split and cake moisture", () => {
  expect(answer("Lagoon detention")).toBe((9 - 1.5) / 0.25 + " days");
  expect(answer("Filter loading")).toBe((180000 + 90000) / 3000 + " gal/day/ft²");
  expect(answer("Unequal flow")).toBe(2400000 * 0.60 / 1800 + " gal/day/ft²");
  expect(answer("Hauling bids")).toBe("B by $" + (48 / 0.20 - 55 / 0.25));
});

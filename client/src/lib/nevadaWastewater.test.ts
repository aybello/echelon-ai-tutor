import { expect, it } from "vitest";
import { US_STATE_CONFIGS, matchedUSCourses, usLocalExamLabel } from "@shared/usExamRouting";
import { regionalWastewaterOutline } from "@shared/usWastewaterRegionalOutline";
import { nevadaWastewater as studies } from "./nevadaWastewater";

const state = US_STATE_CONFIGS.NV;
const routes = [
  ...matchedUSCourses(state, "wastewater-treatment"),
  ...matchedUSCourses(state, "wastewater-collection"),
];

it("limits Nevada lessons to three documented treatment and four voluntary collection grades", () => {
  expect(routes.map(course => usLocalExamLabel(state, course))).toEqual([
    "Grade II", "Grade III", "Grade IV", "Grade 1", "Grade 2", "Grade 3", "Grade 4",
  ]);
  expect(Object.keys(studies).sort()).toEqual(routes.map(course => course.courseKey).sort());
  expect(studies["wpi-class1-wastewater"]).toBeUndefined();
});

for (const course of routes) {
  it("links the correct NWEA reprint and application for " + course.courseKey, () => {
    const study = studies[course.courseKey];
    const program = state.programs.find(entry => entry.stream === course.track)!;
    const collection = course.track === "wastewater-collection";
    const guide = regionalWastewaterOutline("NV", course.courseKey)!;
    expect(guide.edition).toContain("2023 reprint");
    const source = program.sources.find(entry => entry.url === guide.url)!;
    expect(source.title).toContain("Grade " + course.classLevel);
    expect(study.sources.map(s => new URL(s.url).pathname)).toEqual(expect.arrayContaining([
      collection ? "/certificationportal" : "/exam-applications", "/policy-and-procedures", "/faq-applications",
    ]));
    expect(study.sources.every(s => ["https://www.nvwea.org", "https://ndep.nv.gov"].includes(new URL(s.url).origin))).toBe(true);
    expect(study.scope).toMatch(collection ? /voluntary/i : /plant/i);
    expect(study.advice).toContain("exam edition");
    expect(study.notes).toHaveLength(2);
    expect(study.questions).toHaveLength(3);
  });
}

it("provides 21 distinct Nevada decisions and four usable answers per item", () => {
  const questions = Object.values(studies).flatMap(study => study.questions);
  expect(new Set(questions.map(q => q.prompt)).size).toBe(21);
  for (const q of questions) {
    expect(q.topic.trim()).toBeTruthy();
    expect(new Set(q.choices.map(choice => choice.trim().toLowerCase())).size).toBe(4);
    expect(q.choices[q.correct].trim()).toBeTruthy();
    expect(q.explanation).toMatch(/\S.+\. .+/);
  }
});

it("checks the selected result against each worked Nevada calculation", () => {
  function answer(topic: string) {
    const question = Object.values(studies).flatMap(study => study.questions).find(q => q.topic === topic)!;
    return question.choices[question.correct];
  }
  expect(answer("Plant classification")).toBe("Four months");
  expect(answer("Influent loading")).toContain(((2 * 150 / 240 - 1) * 100) + "%");
  expect(answer("Cold-weather operation")).toBe(24000 / (1200 + 300) + " days");
  expect(answer("Reclaimed water storage")).toBe(Math.round(1.2 / (2.4 - 1.6) * 24) + " hours");
  expect(answer("Education records")).toBe("Two courses");
  expect(answer("Camera distance")).toBe(420 - 115 + " ft");
  expect(answer("Start frequency")).toBe("Three starts per hour above");
  expect(answer("Meter balance")).toBe(365 - 220 - 90 + " gpm");
  const difference = 600000 * 0.02 - 70000 * 0.1;
  expect(answer("Risk-based rehabilitation")).toBe("The trunk by $" + difference.toLocaleString("en-US"));
});

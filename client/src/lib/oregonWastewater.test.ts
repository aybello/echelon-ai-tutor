import { expect, it } from "vitest";
import { US_STATE_CONFIGS, matchedUSCourses, usLocalExamLabel } from "@shared/usExamRouting";
import { regionalWastewaterOutline } from "@shared/usWastewaterRegionalOutline";
import { oregonWastewater as studies } from "./oregonWastewater";

const state = US_STATE_CONFIGS.OR;
const routes = [
  ...matchedUSCourses(state, "wastewater-treatment"),
  ...matchedUSCourses(state, "wastewater-collection"),
];

// Page 4 of each WPI guide. The last number is included in the area totals.
const expected = {
  "wastewater-treatment": [
    [39, 38, 10, 13, 10], [37, 40, 10, 13, 12],
    [30, 40, 15, 15, 14], [28, 42, 15, 15, 16],
  ],
  "wastewater-collection": [
    [27, 27, 18, 14, 14, 10], [25, 25, 18, 16, 16, 10],
    [23, 24, 18, 18, 17, 12], [23, 23, 16, 20, 18, 16],
  ],
};

it("keeps eight Oregon standard grades distinct from the Small Wastewater System exam", () => {
  const grades = ["Grade I", "Grade II", "Grade III", "Grade IV"];
  expect(routes.map(course => usLocalExamLabel(state, course))).toEqual([...grades, ...grades]);
  expect(Object.keys(studies).sort()).toEqual(routes.map(course => course.courseKey).sort());
  expect(studies["wpi-class1-wastewater"].scope).toContain("Small Wastewater System");
  expect(studies["wpi-class4-wastewater"].advice).toContain("education beyond high school");
  expect(studies["wpi-class4-water-coll"].advice).toContain("high school or equivalent");
});

for (const course of routes) {
  it("matches the DEQ exam and qualification table for " + course.courseKey, () => {
    const { courseKey, track, classLevel } = course;
    if (!classLevel || (track !== "wastewater-treatment" && track !== "wastewater-collection")) {
      throw new Error("Unexpected Oregon study route " + courseKey);
    }
    const collection = track === "wastewater-collection";
    const study = studies[courseKey];
    const guide = regionalWastewaterOutline("OR", courseKey)!;
    expect(guide.edition).toBe("2025 WPI");
    expect(guide.url).toContain(collection ? "/Collection-" : "/WastewaterTreatment-");
    expect(guide.url).toContain("Class-" + classLevel + "_");
    expect([...guide.topics.map(t => t.count), guide.calculations]).toEqual(expected[track][classLevel - 1]);
    expect(study.scope).toContain("Oregon " + (collection ? "Collection " : "Treatment ") + usLocalExamLabel(state, course));
    expect(study.advice).toContain(collection ? "Table 1" : "Table 2");
    const sources = state.programs.find(program => program.stream === track)!.sources.map(source => source.url);
    for (const source of study.sources) expect(sources).toContain(source.url);
    expect(study.notes).toHaveLength(2);
    expect(study.questions).toHaveLength(3);
  });
}

const questions = Object.values(studies).flatMap(study => study.questions);
it("provides 24 unique Oregon decisions with four distinct choices and worked explanations", () => {
  expect(new Set(questions.map(q => q.prompt)).size).toBe(24);
  expect(new Set(questions.map(q => q.topic)).size).toBe(24);
  for (const question of questions) {
    expect(new Set(question.choices.map(choice => choice.trim().toLowerCase())).size).toBe(4);
    expect(question.choices[question.correct]?.trim()).toBeTruthy();
    expect(question.explanation).toMatch(/\. .+/);
  }
});

it("recomputes the selected Oregon practice answers", () => {
  const answer = (topic: string) => {
    const q = questions.find(item => item.topic === topic)!;
    return q.choices[q.correct];
  };
  expect(answer("Headworks inspection")).toContain(7 - 1 + " inches");
  expect(answer("Suspended solids")).toBe((155 - 143) / 0.2 + " mg/L");
  expect(answer("Treatment Path B")).toBe("Five months");
  expect(answer("Phosphorus trend")).toBe((4 - 2 * 1.5) * 8.34 + " lb/day higher");
  expect(answer("Class II experience")).toBe("Six months");
  expect(answer("Permit average")).toBe(7 * 10 - 56 + " mg/L");
  expect(answer("Camera chainage")).toBe(360 - 95 + " ft");
  expect(answer("Duty sharing")).toBe(100 * 36 / (36 + 12) + "%");
  expect(answer("Collection Path A")).toBe("Four months");
  expect(answer("Service reinstatement")).toBe((34 - 6) / 4 + " hours");
  expect(answer("Outage planning")).toContain(850 - 800 + " gpm short");
  expect(answer("Maintenance economics")).toBe("$" + (5 * 4600 - 18000).toLocaleString("en-US") + " savings");
  expect(answer("Senior collection experience")).toBe("Seven months at Class III or higher");
});

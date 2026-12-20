import { describe, expect, it } from "vitest";
import { US_STATE_CONFIGS, usCatalogueCourses, usLocalExamLabel } from "@shared/usExamRouting";
import { southCarolinaWastewater as studies } from "./southCarolinaWastewater";

const treatmentD = "wpi-class1-wastewater";
const treatmentA = "wpi-class4-wastewater";
const state = US_STATE_CONFIGS.SC;
const classes = {
  [treatmentD]: "Biological Class D",
  [treatmentA]: "Biological Class A",
  "wpi-class1-water-coll": "Voluntary WEASC Level D",
  "wpi-class2-water-coll": "Voluntary WEASC Level C",
  "wpi-class3-water-coll": "Voluntary WEASC Level B",
  "wpi-class4-water-coll": "Voluntary WEASC Level A",
};
const answer = (course: string, topic: string) => {
  const item = studies[course].questions.find(q => q.topic === topic)!;
  return item.choices[item.correct];
};

describe("South Carolina wastewater practice", () => {
  it("uses only the Board's explicit pairings and WEASC's four voluntary levels", () => {
    const courses = [...usCatalogueCourses(state, "wastewater-treatment"), ...usCatalogueCourses(state, "wastewater-collection")];
    expect(Object.fromEntries(courses.map(course => [course.courseKey, usLocalExamLabel(state, course)]))).toEqual(classes);
    expect(Object.keys(studies).sort()).toEqual(Object.keys(classes).sort());
  });

  for (const [key, label] of Object.entries(classes)) {
    it("identifies " + label + " and links the correct authority", () => {
      const study = studies[key];
      const collection = key.endsWith("water-coll");
      expect(study.scope).toContain(collection ? "voluntary Level " + label.slice(-1) : label);
      expect(study.sources.map(source => new URL(source.url).hostname))
        .toContain(collection ? "www.scwaters.org" : "llr.sc.gov");
      expect(study.sources.every(source => source.title && source.url.startsWith("https://"))).toBe(true);
      expect(study.notes).toHaveLength(2);
      expect(study.questions).toHaveLength(3);
      expect(new Set(study.questions.map(q => q.correct)).size).toBe(3);
      for (const question of study.questions) {
        expect(new Set(question.choices).size).toBe(4);
        expect(question.choices[question.correct]?.trim()).toBeTruthy();
        expect(question.explanation).toMatch(/§|Section|Subsections/);
      }
    });
  }

  it("matches the Board’s Class A time limit and separates industrial licensing", () => {
    expect(studies[treatmentD].advice).toContain("three-hour D exam");
    expect(studies[treatmentA].advice).toContain("four hours for Class A");
    expect(studies[treatmentA].advice).toContain("South Carolina Biological A mock uses the same four-hour limit");
    expect(studies[treatmentD].scope).toContain("Physical/Chemical");
    expect(studies[treatmentA].scope).toContain("Physical/Chemical");
    expect(answer(treatmentA, "Operator in charge")).toBe("Biological Class A");
  });

  it("has 18 original prompts and retains the qualifying extra sample, limiting capacity and statutory rate", () => {
    expect(new Set(Object.values(studies).flatMap(study => study.questions.map(q => q.prompt))).size).toBe(18);
    expect(answer(treatmentA, "Discharge monitoring")).toBe((16 + 14 + 24) / 3 + " mg/L");
    expect(answer("wpi-class3-water-coll", "Peak flow")).toContain((900 - Math.min(960, 920, 870)) + " gpm");
    expect(answer("wpi-class3-water-coll", "Emergency storage")).toBe((140 * 90 - 11000).toLocaleString("en-US") + " gal");
    expect(answer("wpi-class4-water-coll", "System review")).toBe(5 / 200 * 100 + " per 100 miles");
  });
});

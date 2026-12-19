import { describe, expect, it } from "vitest";
import { US_STATE_CONFIGS, usCatalogueCourses, usLocalExamLabel } from "@shared/usExamRouting";
import { georgiaWastewater } from "./georgiaWastewater";

const state = US_STATE_CONFIGS.GA;
const treatment = usCatalogueCourses(state, "wastewater-treatment");
const collection = usCatalogueCourses(state, "wastewater-collection");
const courses = [...treatment, ...collection];
const answer = (key: string, index: number) => {
  const item = georgiaWastewater[key].questions[index];
  return item.choices[item.correct];
};

describe("Georgia wastewater study material", () => {
  it("follows the Board guide for each class, including the unnumbered collection certificate", () => {
    const matches = courses.map(course => {
      const { sources } = georgiaWastewater[course.courseKey];
      const guide = sources.find(item => new URL(item.url).hostname === "www.gowpi.org")!;
      return [course.courseKey, usLocalExamLabel(state, course), new URL(guide.url).pathname];
    });
    expect(matches).toEqual([
      ["wpi-class1-wastewater", "Biological Class III", "/download/1147/"],
      ["wpi-class3-wastewater", "Biological Class II", "/download/1153/"],
      ["wpi-class4-wastewater", "Biological Class I", "/download/1156/"],
      ["wpi-class1-water-coll", "Wastewater Collection System Operator", "/download/1188/"],
    ]);
    expect(Object.keys(georgiaWastewater).sort()).toEqual(courses.map(c => c.courseKey).sort());
    expect(georgiaWastewater["wpi-class4-wastewater"].scope).toContain("small systems");
    expect(georgiaWastewater["wpi-class1-wastewater"].scope).toContain("industrial");
  });

  it("keeps credentials, training and edition verification separate from practice", () => {
    expect(georgiaWastewater["wpi-class1-wastewater"].advice).toContain("40 hours");
    expect(georgiaWastewater["wpi-class3-wastewater"].advice).toMatch(/Class III.*48 hours/);
    expect(georgiaWastewater["wpi-class4-wastewater"].advice).toMatch(/Class II.*no additional/);
    expect(georgiaWastewater["wpi-class1-water-coll"].advice).toContain("27 hours");
    for (const course of Object.values(georgiaWastewater)) {
      expect(course.advice).toContain("edition");
      expect(course.notes).toHaveLength(2);
      expect(new Set(course.sources.map(source => source.url)).size).toBe(course.sources.length);
      for (const source of course.sources) {
        const url = new URL(source.url);
        expect(url.protocol).toBe("https:");
        expect(["sos.ga.gov", "rules.sos.ga.gov", "www.gowpi.org"]).toContain(url.hostname);
      }
    }
  });

  it("provides three distinct, explained decisions for each mapped course", () => {
    const prompts = new Set<string>();
    for (const lesson of Object.values(georgiaWastewater)) {
      expect(lesson.questions).toHaveLength(3);
      for (const question of lesson.questions) {
        prompts.add(question.prompt);
        expect(new Set(question.choices.map(option => option.trim().toLowerCase())).size).toBe(4);
        expect(question.choices[question.correct]).toBeTruthy();
        expect(question.explanation.length).toBeGreaterThan(70);
        expect(question.topic).toBeTruthy();
      }
    }
    expect(prompts.size).toBe(12);
  });

  it("uses actual daily flow, the higher spill threshold and inflow during drawdown", () => {
    expect(answer("wpi-class1-wastewater", 1)).toBe((180 - 18) / 180 * 100 + "%");
    expect(answer("wpi-class3-wastewater", 0)).toBe("Biological Class II");
    expect(answer("wpi-class3-wastewater", 1)).toBe(Math.round(2.0 * 12 * 8.34) + " lb");
    expect(answer("wpi-class3-wastewater", 2)).toBe("Oral within 24 hours, written within five days");
    expect(answer("wpi-class4-wastewater", 1)).toBe(Math.max(16 * 1.5, 25) + " mg/L");
    expect(answer("wpi-class1-water-coll", 1)).toBe((600 / 4 + 600 / 10) + " gpm");
    expect(answer("wpi-class1-water-coll", 2)).toBe("Immediately upon learning of the spill");
  });
});

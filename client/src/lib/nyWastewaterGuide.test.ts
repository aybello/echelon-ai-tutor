import { expect, it } from "vitest";
import { collection, hasNYGuide, nyGrade, nyGradeGroups, treatment } from "./nyWastewaterGuide";

it("keeps the twelve NYWEA references separate and accounts for every topic", () => {
  const outlines = new Set<string>();
  for (const stream of [treatment, collection] as const) {
    const grades = nyGradeGroups(stream).flatMap(group => group.grades);
    expect(grades.map(item => item.grade)).toEqual(stream === treatment
      ? ["1", "2", "3", "4", "1A", "2A", "3A", "4A"] : ["1", "2", "3", "4"]);
    for (const item of grades) {
      expect(item.topics.reduce((total, topic) => total + topic.count, 0)).toBe(100);
      expect(item.outline).toMatch(/^https:\/\/www\.gowpi\.org\/wp-content\/uploads\/.+\.pdf$/);
      outlines.add(item.outline);
    }
  }
  expect(outlines.size).toBe(12);
  expect(nyGrade(treatment, "2")?.topics.find(t => t.area === "Process control")?.count).toBe(30);
  expect(nyGrade(treatment, "2a")?.topics.find(t => t.area === "Process control")?.count).toBe(40);
  expect(nyGrade(collection, "2A")).toBeUndefined();
  expect(nyGrade(treatment, "II")).toBeUndefined();
  expect(hasNYGuide("NY", "water-treatment")).toBe(false);
  expect(hasNYGuide("NJ", treatment)).toBe(false);
});

import { describe, expect, it } from "vitest";
import { matchedUSCourses, US_STATE_CONFIGS, usCourseHref, usLocalExamLabel } from "./usExamRouting";
import { usWastewaterOutline } from "./usWastewaterOutline";

const grades = [1, 2, 3, 4] as const;

describe.each(["wastewater-treatment", "wastewater-collection"] as const)("%s", stream => {
  it("pairs each Arizona grade with one active course and keeps its state across study tools", () => {
    const state = US_STATE_CONFIGS.AZ;
    const courses = matchedUSCourses(state, stream);
    expect(courses.map(course => course.classLevel).sort()).toEqual(grades);
    for (const course of courses) {
      expect(course.track).toBe(stream);
      expect(usLocalExamLabel(state, course)).toBe(`Grade ${course.classLevel}`);
      for (const tool of ["practice", "mock", "flashcards", "formula"] as const) {
        const href = usCourseHref(course, tool, state.code);
        expect(href).toBeTruthy();
        const { searchParams } = new URL(href!, "https://example.test");
        expect(searchParams.get("country")).toBe("US");
        expect(searchParams.get("state")).toBe("AZ");
        if (tool === "formula") expect(searchParams.get("course")).toBe(course.courseKey);
      }
    }
  });

  it("accounts for 100 scored items per WPI class with distinct study exercises and matching PDFs", () => {
    const treatment = stream === "wastewater-treatment";
    const expectedCalculations = treatment ? [10, 12, 14, 16] : [10, 10, 12, 16];
    const objectives = new Set<string>();
    for (const grade of grades) {
      const { topics, url, calculations } = usWastewaterOutline(stream, grade);
      expect(calculations).toBe(expectedCalculations[grade - 1]);
      const pdf = new URL(url);
      expect(pdf.origin).toBe("https://gowpi.org");
      expect(decodeURIComponent(pdf.pathname)).toContain(treatment
        ? `/WastewaterTreatment-–-Class-${grade}_mh-fin.pdf`
        : `/Collection-–-Class-${grade}_final.pdf`);
      expect(topics).toHaveLength(treatment ? 4 : 5);
      expect(topics.reduce((sum, topic) => sum + topic.count, 0)).toBe(100);
      expect(new Set(topics.map(topic => topic.name)).size).toBe(topics.length);
      for (const topic of topics) {
        expect(topic.count).toBeGreaterThan(0);
        expect(topic.objective.trim()).not.toBe("");
        expect(objectives.has(topic.objective)).toBe(false);
        objectives.add(topic.objective);
      }
    }
  });
});

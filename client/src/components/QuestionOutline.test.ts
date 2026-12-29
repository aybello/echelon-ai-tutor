import { describe, expect, it } from "vitest";
import { getAllCourses } from "@shared/courseRegistry";
import { practiceCourseAt } from "./QuestionOutline";

describe("practiceCourseAt", () => {
  it("names the course of every active practice page, with or without a trailing slash", () => {
    const active = getAllCourses().filter(course => course.isActive);
    expect(active.length).toBeGreaterThan(100);
    for (const course of active) expect(practiceCourseAt(course.quizPath)?.quizPath, course.quizPath).toBe(course.quizPath);
    expect(practiceCourseAt("/us/practice/fl-water-treatment-c/")?.displayName).toBe("Florida Drinking Water Treatment Class C");
    expect(practiceCourseAt("/class1-water")?.courseKey).toBe("class1-water");
  });

  it("names no course for other pages", () => {
    for (const path of ["/", "/pricing", "/us/mock/fl-water-treatment-c", "/us/practice/not-a-course", "/class1-water-mock", ""]) {
      expect(practiceCourseAt(path), path).toBeUndefined();
    }
  });
});

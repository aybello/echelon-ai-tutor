import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getAllCourses } from "../shared/courseRegistry";
import { prepareAppFallback } from "./staticHead";

const template = readFileSync("client/index.html", "utf8");
const courses = getAllCourses().filter(course => course.isActive && !course.quizPath.startsWith("/quebec"));

describe("titles of shared practice links", () => {
  it("names each course and stays out of search results", () => {
    const titles = new Set<string>();
    for (const course of courses) {
      const { html, status } = prepareAppFallback(template, course.quizPath, "echeloninstitute.ca");
      const title = /<title>([^<]*)<\/title>/.exec(html)?.[1] ?? "";
      if (!title.includes("Practice Questions")) continue;
      expect(status).toBe(200);
      expect(html).toContain('name="robots" content="noindex, follow"');
      titles.add(title);
    }
    expect(titles.size).toBeGreaterThan(100);
  });

  it("titles the Ontario Class 1 page after its course", () => {
    const { html } = prepareAppFallback(template, "/class1-water?mode=quick10", "echeloninstitute.ca");
    expect(html).toContain("<title>Class 1 Water Treatment Practice Questions | Echelon Institute</title>");
    expect(html).toContain("Loading Class 1 Water Treatment questions…");
    expect(html).not.toContain('rel="canonical"');
  });
});

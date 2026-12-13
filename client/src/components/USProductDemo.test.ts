import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/SiteNav", () => ({ ECHELON_LOGO_URL: "/fixture-logo.webp" }));
vi.mock("./HomepageProductDemo.css", () => ({}));
import { gradeChlorineFeedAnswer } from "./USProductDemo";

const source = readFileSync(resolve(process.cwd(), "client/src/components/USProductDemo.tsx"), "utf8");

describe("US landing interactive example", () => {
  it("grades the chlorine feed answer in US units", () => {
    expect(2.0 * 2.5 * 8.34).toBeCloseTo(41.7, 5);
    for (const answer of ["41.7", " 41.70 ", "41.74"]) expect(gradeChlorineFeedAnswer(answer)).toBe("correct");
    for (const answer of ["41", "42", "417", "5", "-41.7"]) expect(gradeChlorineFeedAnswer(answer)).toBe("incorrect");
    for (const answer of ["", "abc", "2*2.5*8.34", "41.7 lbs", "4,1.7"]) expect(gradeChlorineFeedAnswer(answer)).toBe("invalid");
  });

  it("states the question, units and worked steps consistently and links into the US course", () => {
    for (const text of ["2.0 MGD", "2.5 mg/L", "lbs/day", "Feed = 2.0 × 2.5 × 8.34", "41.7 lbs/day"]) expect(source).toContain(text);
    expect(source).toContain('getCourseByKey("us-class1-water")');
    expect(source).toContain('usCourseHref(US_CLASS_ONE_COURSE, "practice")');
    expect(source).not.toMatch(/m³\/d|L\/s/);
  });
});

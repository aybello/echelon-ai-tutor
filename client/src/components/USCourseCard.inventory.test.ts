import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { operatorInventory } from "@shared/operatorInventory";
import { getCourseByKey } from "@shared/courseRegistry";
import { CoursePracticeCount } from "./CoursePracticeCount";
import { sharedUSCourses, US_STATE_CONFIGS } from "@shared/usExamRouting";

vi.mock("wouter", () => ({ Link: ({ children, ...props }: any) => createElement("a", props, children) }));
vi.mock("./UsCoursePurchase", () => ({ default: ({ courseKey, stateCode }: any) => createElement("div", { "data-pass": courseKey, "data-state": stateCode }) }));
import USCourseCard from "./USCourseCard";

beforeEach(() => vi.stubGlobal("React", React));
afterEach(() => vi.unstubAllGlobals());
const course = getCourseByKey("us-texas-class-d-water")!;
const render = (count: number, selected = false) => renderToStaticMarkup(createElement(USCourseCard, {
  course, state: US_STATE_CONFIGS.TX, selected,
  inventory: operatorInventory([{ key: course.courseKey, questionCount: count }]),
}));

describe("combined U.S. catalogue inventory and study context", () => {
  it("uses only unfiltered market counts for all 14 shared WPI courses and their collection aliases", () => {
    const shared = sharedUSCourses().filter(item => item.examFamily === "western");
    expect(shared).toHaveLength(14);
    for (const course of shared) {
      const inventory = operatorInventory([{ key: course.courseKey, questionCount: 1543 }]);
      for (const source of [inventory, operatorInventory()]) {
        const count = source.countFor(course.courseKey)!.toLocaleString("en-US") + " practice questions";
        const us = renderToStaticMarkup(createElement(USCourseCard, { course, inventory: source }));
        expect(us, course.courseKey).not.toContain(count);
        expect(us, course.courseKey).not.toContain("(as of ");
        const canadian = renderToStaticMarkup(createElement(CoursePracticeCount, { courseKey: course.courseKey, inventory: source }));
        expect(canadian, course.courseKey).toContain(count);
      }
    }
  });
  it("shows the current count rather than the old fixed 120-question claim", () => {
    const first = render(135);
    expect(first).toContain("135 practice questions");
    expect(first).not.toContain("120 original");
    expect(first).not.toContain("as of");
    const refreshed = render(207);
    expect(refreshed).toContain("207 practice questions");
    expect(refreshed).not.toContain("135 practice questions");
  });
  it("keeps selected course identity, exact state and scoped study links with the live count", () => {
    const html = render(135, true);
    expect(html).toContain('id="us-selected-course"');
    expect(html).toContain('data-course-key="us-texas-class-d-water"');
    expect(html).toContain('data-state="TX"');
    expect(html).toContain('data-pass="us-texas-class-d-water"');
    expect(html).toContain("country=US&amp;state=TX");
    expect(html).toContain("135 practice questions");
  });
  it("labels a dated fallback as dated instead of presenting it as live inventory", () => {
    const html = renderToStaticMarkup(createElement(USCourseCard, { course, inventory: operatorInventory() }));
    expect(html).toContain("practice questions");
    expect(html).toContain("(as of ");
    expect(html).not.toContain("data-pass");
  });
  it("preserves the historical shared layout hash and imports the separate catalogue additions", () => {
    const bytes = readFileSync("client/src/components/USPageLayout.css");
    expect(createHash("sha256").update(bytes).digest("hex")).toBe("213a0b1b78abd48e2cd7b271e36a64437a059a7dcb63b7308ffd2e877c43f06c");
    expect(readFileSync("client/src/components/USPageLayout.tsx", "utf8")).toContain('import "./USCourseCatalogue.css"');
    expect(readFileSync("client/src/components/USCourseCatalogue.css", "utf8")).toContain(".us-course-card");
  });
});

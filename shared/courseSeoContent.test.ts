import { describe, expect, it } from "vitest";
import { getCourseSeoContent } from "./courseSeoContent";
import { COURSE_SEO_PAGES } from "./seoCatalog";

describe("public course study examples", () => {
  it("gives every published course its own focus, worked example and FAQ", () => {
    const seen = new Set<string>();
    for (const { courseKey } of COURSE_SEO_PAGES) {
      const example = getCourseSeoContent(courseKey);
      expect(example, courseKey).toBeDefined();
      expect(example!.question, courseKey).toMatch(/\?$/);
      expect(example!.faqQuestion, courseKey).toMatch(/\?$/);
      for (const text of Object.values(example!)) {
        expect(text.trim(), courseKey).not.toBe("");
        expect(seen.has(text), courseKey).toBe(false);
        seen.add(text);
      }
    }
  });

  it("does not infer an example for an unlisted course or inherited key", () => {
    for (const key of ["future-course", "constructor", "__proto__"]) {
      expect(getCourseSeoContent(key)).toBeUndefined();
    }
  });

  it("keeps the public collection keys distinct from wastewater treatment", () => {
    for (const level of [1, 2, 3, 4]) {
      const collection = getCourseSeoContent(`wpi-class${level}-water-coll`);
      expect(collection?.focus).toMatch(/sewer|pump/i);
    }
  });

  // Cross-check sample calculations across the different unit systems.
  it.each([
    ["class1-ww", ((240 - 90) / 240) * 100 + "%"],
    ["class2-ww", (8000 * 125 - 4000 * 200) / 1000 + " kg/day"],
    ["class3-ww", 1200 - 1080 + " kg/day"],
    ["class4-ww", "$" + (6 / 0.2 - 6 / 0.25) * 60],
    ["class3-water", (300 * 20 + 100 * 60) / (300 + 100) + " mg/L"],
    ["class2-wastewater-coll", (10 * 0.6 * 1000) / (5 * 60) + 5 + " L/s"],
    ["wpi-class3-wastewater", 0.1 * 900 + 0.9 * 100 + " mg/L"],
    ["wpi-class4-water-dist", 2 / 0.25 + " hours"],
    ["us-class1-water", (500 * 16 * 60) / 1000000 + " MGD"],
    ["us-class1-water-dist", Math.round(115.5 / 2.31) + " psi"],
    [
      "us-texas-class-d-water",
      (180000 - (75000 - 60000)).toLocaleString("en-US") + " gallons",
    ],
  ])("shows the calculated result for %s", (key, result) => {
    expect(getCourseSeoContent(key)?.explanation).toContain(result);
  });
});

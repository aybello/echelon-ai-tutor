import { describe, expect, it } from "vitest";
import { matchedUSCourses, US_STATE_CONFIGS } from "./usExamRouting";
import { regionalWastewaterOutline } from "./usWastewaterRegionalOutline";

// Independent transcriptions of page 3 (NV and GA) and page 4 (SC).
// Tuples contain course key, calculation count, topic counts and a document identifier.
type Reference = [course: string, calculations: number, counts: number[], document: string];
const examples: Record<"NV" | "GA" | "SC", Reference[]> = {
  NV: [
    ["wpi-class2-wastewater", 12, [15, 20, 25, 30, 10], "317995_2ca89eedc61d417d9f56fc9098c67f44.pdf"],
    ["wpi-class3-wastewater", 15, [15, 20, 25, 30, 10], "317995_095051ca7f324c319b9c1a85dda31151.pdf"],
    ["wpi-class4-wastewater", 18, [20, 15, 20, 35, 10], "317995_3045551ecb1a4b008df1f09c27572331.pdf"],
    ["wpi-class1-water-coll", 8, [28, 20, 18, 18, 16], "317995_c12f46ff97c64f6782aaf0bcc664f6d9.pdf"],
    ["wpi-class2-water-coll", 10, [23, 23, 15, 15, 24], "317995_b64ecf4247be4a1ba4cb4425d6b5fc8c.pdf"],
    ["wpi-class3-water-coll", 12, [25, 25, 15, 15, 20], "317995_25831709c2064ff8972b03f11e3b38c8.pdf"],
    ["wpi-class4-water-coll", 15, [25, 25, 15, 15, 20], "317995_b13adfd85d2b419684ed5f4d1ca9dd1c.pdf"],
  ],
  GA: [
    ["wpi-class1-wastewater", 10, [10, 25, 25, 30, 10], "1147"],
    ["wpi-class3-wastewater", 15, [15, 20, 25, 30, 10], "1153"],
    ["wpi-class4-wastewater", 18, [20, 15, 20, 35, 10], "1156"],
    ["wpi-class1-water-coll", 8, [28, 20, 18, 18, 16], "1188"],
  ],
  SC: [
    ["wpi-class1-wastewater", 10, [39, 38, 10, 13], "WastewaterTreatment-–-Class-1_mh-fin.pdf"],
    ["wpi-class4-wastewater", 16, [28, 42, 15, 15], "WastewaterTreatment-–-Class-4_mh-fin.pdf"],
    ["wpi-class1-water-coll", 10, [27, 27, 18, 14, 14], "Collection-–-Class-1_final.pdf"],
    ["wpi-class2-water-coll", 10, [25, 25, 18, 16, 16], "Collection-–-Class-2_final.pdf"],
    ["wpi-class3-water-coll", 12, [23, 24, 18, 18, 17], "Collection-–-Class-3_final.pdf"],
    ["wpi-class4-water-coll", 16, [23, 23, 16, 20, 18], "Collection-–-Class-4_final.pdf"],
  ],
};

describe.each(["NV", "GA", "SC"] as const)("%s wastewater study references", code => {
  it("covers exactly the matched treatment and collection courses", () => {
    const courses = matchedUSCourses(US_STATE_CONFIGS[code]).filter(c => c.track.startsWith("wastewater-"));
    expect(courses.map(c => c.courseKey).sort()).toEqual(examples[code].map(row => row[0]).sort());
  });

  for (const [course, calculations, counts, document] of examples[code]) {
    it(`uses the published subject and calculation counts for ${course}`, () => {
      const outline = regionalWastewaterOutline(code, course)!;
      expect(outline.edition).toBe(code === "SC" ? "2025 WPI" : "ABC (April 2023 reprint)");
      const { origin, pathname } = new URL(outline.url);
      const resource = origin + decodeURIComponent(pathname);
      if (code === "GA") expect(resource).toBe(`https://www.gowpi.org/download/${document}/`);
      if (code === "NV") expect(resource).toBe(`https://www.nvwea.org/_files/ugd/${document}`);
      if (code === "SC") expect(resource).toBe(`https://gowpi.org/wp-content/uploads/2026/04/${document}`);
      expect(outline.calculations).toBe(calculations);
      expect(outline.topics.map(t => t.count)).toEqual(counts);
      expect(outline.topics.reduce((total, t) => total + t.count, 0)).toBe(100);
      expect(new Set(outline.topics.map(t => t.name)).size).toBe(counts.length);
      expect(new Set(outline.topics.map(t => t.objective)).size).toBe(counts.length);
      expect(outline.topics.every(t => t.name.trim() && t.objective.trim())).toBe(true);
    });
  }
});

it.each([
  ["NV", "wpi-class1-wastewater"], ["SC", "wpi-class2-wastewater"], ["SC", "wpi-class3-wastewater"],
  ["GA", "wpi-class2-wastewater"], ["GA", "wpi-class2-water-coll"], ["GA", "wpi-class1-water"],
  ["NV", "wpi-class1-wastewater-coll"], ["SC", "tx-wastewater-d"], ["TX", "wpi-class1-wastewater"],
  ["AZ", "wpi-class1-wastewater"], ["", ""], ["GA", "constructor"],
])("does not infer a reference for %s / %s", (state, course) => {
  expect(regionalWastewaterOutline(state, course)).toBeUndefined();
});

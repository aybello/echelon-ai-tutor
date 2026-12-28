import { describe, expect, it } from "vitest";
import { isSharedProgram, US_STATE_CONFIGS } from "@shared/usExamRouting";
import { usProgramSummary } from "@shared/usProgramSummary";
import { mockCourses } from "./usMockFinder";
import { bankMockGuidance, editionMockGuidance } from "./usMockGuidance";
import { loadStudyPaths } from "./usStudyPaths";

const state = US_STATE_CONFIGS.VT;
const treatment = state.programs.find(p => p.stream === "wastewater-treatment")!;

describe("Vermont Domestic Municipal Pollution Abatement exams", () => {
  it("opens the matching PSI exam for each domestic license, including Grade 5", async () => {
    const paths = await loadStudyPaths("vt-wastewater-treatment");
    const listings = [
      ["I", "X65XZNMQ"],
      ["II", "M8ABXQY5"],
      ["III", "BMY5N7WG"],
      ["IV", "RZH7TARF"],
      ["V", "BMY5N7WU"],
    ];
    expect(paths).toHaveLength(listings.length);
    listings.forEach(([grade, id], index) => {
      const plan = paths.find(p => p.id === "domestic-" + grade.toLowerCase());
      expect(plan?.label).toBe("Domestic " + grade);
      expect(plan?.source.title).toContain("Domestic Municipal Pollution Abatement Grade " + (index + 1));
      expect(plan?.source.url).toBe("https://test-takers.psiexams.com/abc-vt/test/" + id);
    });
  });

  it("distinguishes PSI's timed exam from the tutorial and Echelon practice targets", () => {
    const note = usProgramSummary(state, treatment);
    expect(note).toContain("Domestic");
    expect(note).toContain("three hours");
    expect(note).toContain("A–D");
    expect(note).toContain("industrial");
    expect(note).not.toMatch(/\b(?:100|110)\b|70%/);
    expect(treatment.systemReview?.source).toBe("https://test-takers.psiexams.com/api/content/bulletin/5403");
    const bulletin = treatment.sources.find(s => s.url === treatment.systemReview?.source);
    expect(bulletin?.evidence).toContain("tutorial");
    expect(treatment.systemReview?.unresolved).toMatch(/scored.*unscored.*passing/);
    expect(treatment.verifiedSharedLevels).toEqual([]);
    expect(isSharedProgram(treatment)).toBe(false);
    for (const program of state.programs.filter(p => p !== treatment)) {
      expect(program.sources.some(s => s.url === bulletin?.url)).toBe(false);
    }
  });
});

describe("PSI wastewater treatment practice", () => {
  it.each([
    ["VT", "Standard practice", "/us/mock/vt-wastewater-treatment?country=US&state=VT"],
    ["WA", "General practice", "/us/wastewater/treatment?state=WA&tab=mock"],
  ] as const)("matches the %s mock finder to the course without creating a grade equivalent", (code, label, href) => {
    const courses = mockCourses(US_STATE_CONFIGS[code], "wastewater-treatment");
    expect(courses).toHaveLength(1);
    expect(courses[0].choices).toHaveLength(1);
    const choice = courses[0].choices[0];
    expect(choice).toMatchObject({
      href, label, parts: [{ questions: 100, unscored: 0, minutes: 180, target: "70%" }],
    });
    expect(choice.note).toContain("A–D");
    expect(choice.note).toMatch(/tutorial.*does not count toward exam time or score/);
    if (code === "VT") {
      expect(choice.note).toBe(bankMockGuidance("vt-wastewater-treatment", code));
      expect(choice.note).toContain("Domestic Grades I–V");
      expect(choice.note).toContain("three hours");
      expect(choice.note).toMatch(/Echelon.*question count.*target/);
    } else {
      expect(choice.note).toBe(editionMockGuidance(code, "treatment"));
      expect(choice.note).toContain("Ecology approval");
      expect(choice.note).toContain("at least 70%");
      expect(choice.note).toMatch(/Echelon.*question count.*timer/);
      expect(choice.note).not.toContain("three hours");
    }
    expect(mockCourses(US_STATE_CONFIGS[code], "wastewater-collection")
      .flatMap(course => course.choices).some(c => c.note === choice.note)).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { US_STATE_CONFIGS, isSharedProgram } from "@shared/usExamRouting";
import { mockCourses } from "./usMockFinder";

describe("New York drinking water practice", () => {
  const state = US_STATE_CONFIGS.NY;

  it.each([
    ["water-treatment", "C, IIB, IB, IIA, and IA"],
    ["water-distribution", "C and D"],
  ] as const)("keeps the %s grade selection separate from the practice settings", (stream, grades) => {
    const courses = mockCourses(state, stream);
    expect(courses).toHaveLength(1);
    const { choices } = courses[0];
    expect(choices).toHaveLength(1);
    expect(choices[0]).toMatchObject({
      href: `/us/mock/ny-${stream}?country=US&state=NY`,
      label: "Standard practice",
      parts: [{ questions: 100, unscored: 0, minutes: 180, target: "70%" }],
    });
    expect(choices[0].note).toContain("combines grades " + grades);
    expect(choices[0].note).toContain("study material");
    expect(choices[0].note).toContain("Echelon");
    expect(choices[0].note).toContain("NYSDOH");
    expect(choices[0].note).toContain("oral or practical");
  });

  it.each(["water-treatment", "water-distribution"] as const)(
    "does not assign %s an exam based on WPI membership, wastewater listings or a hiring test",
    stream => {
      const program = state.programs.find(p => p.stream === stream)!;
      expect(program.examSystem).toBe("unverified");
      expect(program.verifiedSharedLevels).toEqual([]);
      expect(isSharedProgram(program)).toBe(false);
      const evidence = (domain: string) => program.sources.find(s => new URL(s.url).hostname === domain)?.evidence;
      expect(evidence("gowpi.org")).toMatch(/member/i);
      expect(evidence("www.psiexams.com")).toMatch(/wastewater/i);
      expect(evidence("www.cs.ny.gov")).toMatch(/hiring/i);
      expect(program.systemReview?.unresolved).toContain("unscored");
    },
  );
});

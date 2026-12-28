import { describe, expect, it } from "vitest";
import { getStateBySlug, getUSProgramCoverage, isSharedProgram } from "./usExamRouting";
import { usProgramSummary } from "./usProgramSummary";

const state = getStateBySlug("washington")!;
const treatment = state.programs.find(p => p.stream === "wastewater-treatment")!;
const psi = "https://test-takers.psiexams.com";

describe("Washington wastewater treatment exam guidance", () => {
  it.each([
    ["I", "ERGLDDH5", 5088],
    ["II", "KGNRTTZG", 5089],
    ["III", "QXGUBBVE", 5090],
    ["IV", "FMB9668Z", 5091],
  ] as const)("pairs Group %s with the PSI listing and its linked exam bulletin", (group, id, bulletin) => {
    const listing = treatment.sources.find(s => s.url === psi + "/abc-waww/test/" + id);
    const instructions = treatment.sources.find(s => s.url === psi + "/api/content/bulletin/" + bulletin);
    expect(listing?.title).toContain("Group " + group + " ·");
    expect(instructions?.title).toContain("Group " + group + " ·");
    expect(instructions?.evidence).toContain("A–D");
  });

  it("separates timed questions from the optional tutorial and the practice settings", () => {
    const note = usProgramSummary(state, treatment);
    expect(note).toContain("multiple-choice");
    expect(note).toContain("A–D");
    expect(note).toContain("bookmark");
    expect(note).toContain("tutorial");
    expect(note).toContain("at least 70%");
    expect(note).toContain("retest after 14 days");
    expect(note).toContain("test center instructions list 30 days");
    expect(note).toContain("three attempts per year");
    expect(note).toContain("Confirm eligibility before rebooking");
    expect(note).not.toMatch(/\b(?:100|110|180|three hours)\b/i);
    expect(note).toContain("only for Group I OIT");
    expect(note).toContain("one group above");
    expect(treatment.systemReview?.unresolved).toMatch(/scored.*unscored/);
  });

  it("does not infer a WPI class or reassign any other Washington stream", () => {
    expect(treatment.verifiedSharedLevels).toEqual([]);
    expect(treatment.localLabelsByWpiClass).toBeUndefined();
    expect(isSharedProgram(treatment)).toBe(false);
    expect(getUSProgramCoverage(treatment).hasSharedCourse).toBe(false);
    for (const program of state.programs.filter(p => p !== treatment)) {
      expect(program.sources.some(s => s.url.includes("abc-waww") || /bulletin\/(508[89]|509[01])$/.test(s.url))).toBe(false);
    }
  });
});

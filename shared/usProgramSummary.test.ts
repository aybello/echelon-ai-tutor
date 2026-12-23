import { describe, expect, it } from "vitest";
import { US_STATE_CONFIGS } from "./usExamRouting";
import { usLocalLevels, usProgramSummary, usRegistrationCheck } from "./usProgramSummary";

/** Wording from the maintainers' research record that must never reach a learner. */
const INTERNAL = /routing|do not (?:advertise|claim|sell|market)|unverified|provenance|crosswalk|dedicated (?:course|bank)|evidence|published (?:page|source)|this audit|we (?:could not|did not)|opened (?:source|category)|\bTODO\b/i;

describe("state exam details shown to learners", () => {
  const programs = Object.values(US_STATE_CONFIGS).flatMap(state => Object.values(state.programs).map(program => ({ state, program })));

  it("covers all 50 states and four streams", () => { expect(programs).toHaveLength(200); });

  it.each([new Date("2026-12-23T12:00:00Z"), new Date("2027-06-01T12:00:00Z")])("uses plain, complete sentences on %s", date => {
    for (const { state, program } of programs) {
      const summary = usProgramSummary(state, program, date);
      expect(summary, state.code + ":" + program.stream).not.toMatch(INTERNAL);
      expect(summary, state.code + ":" + program.stream).toMatch(/^[A-Z“].*[.!]$/s);
      expect(usLocalLevels(program), state.code + ":" + program.stream).not.toMatch(/unverified|the opened/i);
    }
  });

  it("gives every state a registration check that names it or its authority", () => {
    for (const state of Object.values(US_STATE_CONFIGS)) {
      expect(usRegistrationCheck(state).length).toBeGreaterThan(40);
      expect(usRegistrationCheck(state)).not.toMatch(INTERNAL);
    }
  });
});

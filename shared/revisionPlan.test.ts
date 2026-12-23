import { describe, it, expect } from "vitest";
import { revisionTopics, examPreparation, localStudyDay, type RevisionEvidence } from "./revisionPlan";
import { revisionConcept } from "./revisionConcepts";

const day = 86400000;
const miss: RevisionEvidence = { topic: "Calculations", concept: "overflow", firstAt: day, firstRight: false, lastMissAt: day, unresolvedMockMiss: true };
const unseen = { ...miss, firstAt: null, lastMissAt: null, unresolvedMockMiss: false };
const success = (at: number) => ({ ...unseen, firstAt: at, firstRight: true });

describe("mastery and delayed checks", () => {
  it("keeps repeats and other skills out of first-attempt transfer", () => {
    expect(revisionTopics([miss, ...Array(4).fill(success(2 * day)), { ...success(5 * day), concept: "weir" }, unseen], 5 * day)[0])
      .toMatchObject({ first: 5, right: 4, mockMisses: 1, due: true, strong: false, retained: false });
    expect(revisionTopics([miss, unseen], 4 * day - 1)[0].due).toBe(false);
    expect(revisionTopics([miss, unseen], 4 * day)[0].due).toBe(true);
    expect(revisionTopics([{ ...miss, lastMissAt: 3 * day }, unseen, success(4 * day)], 5 * day)[0].due).toBe(false);
  });
  it("requires a different first attempt after the interval and enough evidence", () => {
    expect(revisionTopics([miss, success(4 * day)], 4 * day)[0]).toMatchObject({ retained: true, strong: false });
    expect(revisionTopics([miss, ...Array(4).fill(success(4 * day))], 4 * day)[0]).toMatchObject({ retained: true, strong: true, due: false });
    expect(revisionTopics([miss], 8 * day)[0]).toMatchObject({ due: false, checkAt: null });
    expect(revisionTopics([unseen], 8 * day)).toEqual([]);
  });
  it("chooses a known calculation or leaves a normal bank topic alone", () => {
    expect(revisionConcept("Find the surface overflow rate")?.id).toEqual("overflow");
    expect(revisionConcept("Calculez la demande en chlore")?.id).toEqual("chlorine");
    expect(revisionConcept("A storage tank holds water.")).toBeUndefined();
  });
  it("leaves a day for final preparation and adapts to the actual date", () => {
    expect(localStudyDay(new Date(2026, 2, 8, 23, 59))).toBe("2026-03-08");
    expect(examPreparation(10, 22)).toEqual({ phase: "practice", count: 3 });
    expect(examPreparation(3, 22)).toEqual({ phase: "revision", count: 11 });
    expect(examPreparation(0, 22)).toEqual({ phase: "final", count: 3 });
  });
});

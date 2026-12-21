import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import * as formats from "../shared/usMockFormat";
import { usWastewaterMock } from "../shared/usWastewaterMock";
import { ENV } from "./_core/env";
import { issueMockSession, mockSpecification, scoredMockQuestionNums, verifyMockSession } from "./mockExamSession";

describe("Mississippi DEQ four-hour wastewater mocks", () => {
  const original = ENV.cookieSecret;
  beforeAll(() => { ENV.cookieSecret = "test-only-mississippi"; });
  afterAll(() => { ENV.cookieSecret = original; });

  const scored = Array.from({ length: 100 }, (_, i) => i + 1);
  const owner = "synthetic-learner";
  function form(courseKey: string, state?: string) {
    const spec = mockSpecification(courseKey, state);
    const questionNums = Array.from({ length: spec.count }, (_, i) => i + 1);
    return { ...spec, owner, preview: false, questionNums, unscoredQuestionNums: questionNums.slice(spec.scoredCount) };
  }

  it.each([1, 2, 3, 4])("signs Class %i with its own clock and preserves the generic attempt", grade => {
    const key = `wpi-class${grade}-wastewater`;
    const generic = issueMockSession(form(key), 1000);
    const regional = form(key, "MS");
    expect(regional).toMatchObject({ count: grade === 4 ? 110 : 100, scoredCount: 100, duration: 14400, timerState: "MS" });
    expect(regional.pretestState).toBeUndefined();
    expect(formats.regionalMockState(key, "MS")).toBe("MS");
    expect(usWastewaterMock(key, "MS")?.fourHourExam).toBe(true);
    const active = verifyMockSession(issueMockSession(regional, 1000).token, owner);
    expect(active).toMatchObject({ deadline: 14401000, timerState: "MS" });
    expect(scoredMockQuestionNums(active)).toEqual(scored);
    expect(() => issueMockSession({ ...regional, duration: 10800 })).toThrow("complete");
    expect(() => issueMockSession({ ...regional, timerState: undefined })).toThrow("complete");
    const previous = verifyMockSession(generic.token, owner);
    expect(previous.timerState).toBeUndefined();
    expect(previous.deadline).toBe(10801000);
    expect(scoredMockQuestionNums(previous)).toEqual(scored);
  });

  it.each(["ms-wastewater-treatment", "ms-wastewater-collection"])("keeps earlier %s drafts on their original deadline", key => {
    // Issue the fixture under the former default, then restore the current rules before verification.
    const previous = vi.spyOn(formats, "usMockFormat").mockReturnValue(undefined);
    let token: string;
    try {
      token = issueMockSession(form(key), 1000).token;
    } finally {
      previous.mockRestore();
    }
    const restored = verifyMockSession(token, owner);
    expect(restored.deadline).toBe(10801000);
    expect(scoredMockQuestionNums(restored)).toEqual(scored);
    const current = form(key);
    expect(form(key, "MS")).toEqual(current);
    expect(formats.regionalMockState(key, "MS")).toBeUndefined();
    expect(current.timerState).toBeUndefined();
    expect(current.duration).toBe(14400);
    const signed = verifyMockSession(issueMockSession(current, 1000).token, owner);
    expect(signed.deadline).toBe(14401000);
    expect(scoredMockQuestionNums(signed)).toEqual(scored);
    expect(() => issueMockSession({ ...current, duration: 10800 })).toThrow("complete");
  });

  it.each(["ms-water-distribution", "ms-water-treatment", "wpi-class1-water-coll", "wpi-class4-water"])(
    "leaves %s outside the DEQ regional clock", key => {
      expect(formats.regionalMockState(key, "MS")).toBeUndefined();
      const unrelated = form(key, "MS");
      expect(unrelated).toEqual(form(key));
      expect(unrelated.duration).toBe(10800);
      expect(() => issueMockSession({ ...unrelated, timerState: "MS", duration: 14400 })).toThrow("complete");
    },
  );
});

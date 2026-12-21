import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getCourseByKey, wastewaterStreamForProduct } from "../shared/courseRegistry";
import { usCourseHref } from "../shared/usExamRouting";
import { extendedStateFor, extendedStates } from "../shared/extendedMock";
import { usStateIdentity } from "../shared/usStateNames";
import { wastewaterEdition } from "../shared/wastewaterPaths";
import { mockSpecification } from "./mockExamSession";
import { banks } from "./wastewaterCourses/banks";

type Review = {
  id: number; state: string; key: string; path: string; scope: string; extended: boolean;
  source: string; evidence: string; action: string; status: string;
  practice: { count: number; scored: number; minutes: number; percent: number };
  observed: { items: number | null; scored: number | null; minutes: number | null; threshold: string | null };
};
const records: Review[] = JSON.parse(readFileSync("docs/us-launch/us-format-review-2026-12.json", "utf8"));

describe("December review of outstanding US operator practice links", () => {
  it("has one source and disposition per route and limits the optional ten to supported pairings", () => {
    expect(new Set(records.map(row => row.path)).size).toBe(179);
    expect(records.map(row => row.id)).toEqual(Array.from({ length: 179 }, (_, i) => i + 1));
    const extended = records.filter(row => row.extended);
    expect(extended).toHaveLength(54);
    for (const state of extendedStates) for (const key of new Set(records.map(row => row.key))) {
      expect(!!extendedStateFor(key, state)).toBe(extended.some(row => row.key === key && row.state === state));
    }
  });

  it.each(records)("checks $state $key against the practice settings and documented limits", row => {
    const code = usStateIdentity(row.state)!.code;
    const course = getCourseByKey(row.key)!;
    // Verify the course-owned path independently of dated sale eligibility.
    const path = wastewaterStreamForProduct(row.key) ? usCourseHref(course, "mock", code)
      : course.mockExamPath + "?country=US&state=" + code;
    expect(path).toBe(row.path);
    expect(new URL(row.source).protocol).toBe("https:");
    for (const field of [row.scope, row.evidence, row.action]) expect(field.trim().length).toBeGreaterThan(0);
    const stream = wastewaterStreamForProduct(row.key);
    if (stream) {
      const { questions, durationMinutes, passPercent } = banks[wastewaterEdition(stream, code)!.key].metadata.exam;
      expect(row.practice).toEqual({ count: questions, scored: questions, minutes: durationMinutes, percent: passPercent });
    } else {
      const form = mockSpecification(row.key, code);
      expect(row.practice).toEqual({ count: form.count, scored: form.scoredCount, minutes: form.duration / 60,
        percent: Math.round(form.passThreshold * 100) });
    }
    if (row.observed.scored !== null) expect(row.practice.scored).toBe(row.observed.scored);
    if (row.observed.minutes !== null) expect(row.practice.minutes).toBe(row.observed.minutes);
    if (row.extended) {
      expect(row.status).toBe("variable");
      expect(row.observed.scored).toBe(100);
      expect(mockSpecification(row.key, code, undefined, undefined, true)).toMatchObject({
        count: 110, scoredCount: 100, extendedState: code,
      });
    } else expect(() => mockSpecification(row.key, code, undefined, undefined, true)).toThrow();
  });
});

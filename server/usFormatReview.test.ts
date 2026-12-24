import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getCourseByKey, wastewaterStreamForProduct } from "../shared/courseRegistry";
import { getStateByCode, usCatalogueCourses, usCourseHref } from "../shared/usExamRouting";
import { extendedStateFor } from "../shared/extendedMock";
import { usStateIdentity } from "../shared/usStateNames";
import { municipalMock } from "../shared/municipalMock";
import { treatmentMockProfiles } from "../shared/treatmentGradeMock";
import { wastewaterEdition, wastewaterProductKey } from "../shared/wastewaterPaths";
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
    // Later source reviews add routes outside this historical sample.
    // Check all pairings independently in wpiGradeAlignment.test.ts.
    for (const { state, key } of records) {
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

// A provider question is independent of a learner's route or practice settings.
// Keep the dated population explicit so resolving a supplier never removes
// a course from coverage. See docs/us-launch/US-30-MOCK-AUDIT.md.
it("covers all 30 reviewed programs, including routes outside the earlier 179-link sample", () => {
  const cohort = {
    "wastewater-treatment": "AR CA FL MD MO NJ NC ND OK TX VT WA WV",
    "wastewater-collection": "AR FL MD MO NJ NC ND OK TX VA WA WV",
    "water-treatment": "NY WV",
    "water-distribution": "NY VA WV",
  };
  const date = new Date("2026-12-24T12:00:00Z");
  const routes = new Set<string>();
  const settings = new Map<string, string>();
  for (const [stream, states] of Object.entries(cohort)) for (const code of states.split(" ")) {
    const state = getStateByCode(code)!;
    const edition = stream === "wastewater-treatment" ? wastewaterEdition("treatment", code)
      : stream === "wastewater-collection" ? wastewaterEdition("collection", code) : undefined;
    const courses = usCatalogueCourses(state, stream, date);
    if (edition) {
      expect(courses).toHaveLength(0);
      courses.push(getCourseByKey(wastewaterProductKey(edition.stream))!);
    }
    expect(courses.length, code + " " + stream).toBeGreaterThan(0);
    for (const course of courses) {
      const path = usCourseHref(course, "mock", state.code)!;
      expect(new URL(path, "https://example.test").searchParams.get("state")).toBe(code);
      expect(routes.has(path), path).toBe(false);
      routes.add(path);
      const record = (count: number, minutes: number, threshold: number, grade?: string) => {
        const id = code + "/" + course.courseKey + (grade ? "/" + grade : "");
        expect(settings.has(id), id).toBe(false);
        settings.set(id, [count, minutes, threshold].join("/"));
      };
      if (edition) {
        const general = banks[edition.key].metadata.exam;
        record(general.questions, general.durationMinutes, general.passPercent);
        for (const form of treatmentMockProfiles(edition.key))
          record(form.questions, form.durationMinutes, form.passPercent, form.grade);
      } else {
        const options = municipalMock(course.courseKey)?.choices ?? [];
        for (const choice of [undefined, ...options]) {
          if (choice?.written) throw new Error("Review new self-assessed form in " + course.courseKey);
          const form = mockSpecification(course.courseKey, code, date, choice?.grade);
          expect(form.count).toBe(form.scoredCount);
          record(form.count, form.duration / 60, form.passThreshold * 100, choice?.grade);
        }
      }
    }
  }
  expect(routes.size).toBe(41);
  expect(settings.size).toBe(54);
  // These are practice settings only. California's point and math thresholds
  // are tested separately through signed submission in regionalWastewaterMocks.
  expect(Object.fromEntries([...settings].filter(([, form]) => form !== "100/180/70"))).toEqual({
    "CA/ca-wastewater-treatment-i": "80/150/70", "CA/ca-wastewater-treatment-i/I": "80/150/70",
    "CA/ca-wastewater-treatment/II": "90/150/70", "CA/ca-wastewater-treatment/III": "61/210/70",
    "CA/ca-wastewater-treatment-iv": "64/240/70", "CA/ca-wastewater-treatment-iv/IV": "64/240/70",
    "CA/ca-wastewater-treatment-v": "70/240/70", "CA/ca-wastewater-treatment-v/V": "70/240/70",
    "FL/fl-wastewater-treatment-d": "50/120/70", "MD/us-ww-treatment/5A": "125/180/69.5",
    "OK/ok-wastewater-collection": "50/180/70", "TX/tx-wastewater-a": "100/360/70",
    "TX/tx-wastewater-a/TX-MIX": "100/360/70",
  });
});

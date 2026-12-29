import { describe, it, expect, vi } from "vitest";
import { waterLesson } from "../client/src/lib/waterStudy";
import { getCourseWorkspaceTabs, getFormulaStudyLinks } from "../client/src/lib/courseNavigation";
import { localStudyLesson } from "../client/src/lib/usWastewaterLesson";
import { getCourseByKey } from "../shared/courseRegistry";
import { courseProvinceHref, safeCurrentDestination, usCoursePassHref } from "../shared/funnelNavigation";
import { US_STATE_CONFIGS, matchedUSCourses, usCatalogueCourses, usCourseHref, usLocalExamLabel } from "../shared/usExamRouting";
import { waterPracticeContext, waterPracticeFromQuery, waterPracticeHref, waterPracticeRoutes } from "../shared/usWaterPractice";
import { resolveUSStudyContext } from "./usStudyContextServer";
import { auditUSCatalogue, readAvailability } from "../scripts/audit-us-catalogue";

describe("Local water study on shared reference banks", () => {
  it.each(waterPracticeRoutes)("keeps $state $stream independent across practice and purchase", route => {
    const state = US_STATE_CONFIGS[route.state];
    const course = getCourseByKey(route.courseKey)!;
    const href = waterPracticeHref(route);
    const search = "?country=US&state=" + state.code;
    expect(usCatalogueCourses(state, route.stream)).toContainEqual(course);
    expect(matchedUSCourses(state, route.stream)).not.toContainEqual(course);
    expect(usLocalExamLabel(state, course)).toBeUndefined();
    expect(localStudyLesson(state, course)).toMatchObject({ href, kind: "water" });
    expect(safeCurrentDestination(href + "&token=secret")).toBe(href);
    expect(waterPracticeContext(search, course.courseKey)).toBe(route);
    expect(waterPracticeFromQuery(new URL(href, "https://example.test").searchParams)).toBe(route);
    expect(usCoursePassHref(course.courseKey, search))
      .toBe("/us/courses" + search + "&stream=" + route.stream + "&usProduct=" + route.courseKey + "#course-prices");
    const tabs = getCourseWorkspaceTabs(course);
    expect(tabs.find(t => t.kind === "games")?.href).toBe("/us/games/" + course.courseKey);
    for (const tab of tabs) {
      expect(courseProvinceHref(tab.href, course.courseKey, undefined, search)).toContain("state=" + state.code);
    }
    const formula = new URL(usCourseHref(course, "formula", state.code)!, "https://example.test");
    expect(getFormulaStudyLinks(formula.pathname, formula.search)).toMatchObject({
      practiceHref: usCourseHref(course, "practice", state.code),
      mockHref: usCourseHref(course, "mock", state.code),
    });
    expect(resolveUSStudyContext(course.courseKey, state.code, "US")).toMatchObject({
      stateName: state.name, unitConvention: "us-customary", criteriaEdition: expect.stringContaining("Multi-state"),
    });
    expect(resolveUSStudyContext(course.courseKey, state.code, "CA")).toBeNull();
  });

  it("rejects unsupported combinations and ambiguous lesson selectors", () => {
    for (const route of waterPracticeRoutes) {
      const query = waterPracticeHref(route).split("?")[1];
      for (const extra of ["state=VA", "stream=water-treatment", "lesson=wwsp", "grade=1", "usProduct=oit", "country=CA", "province=NS", "country=US&country=US"]) {
        expect(waterPracticeFromQuery(new URLSearchParams(query + "&" + extra))).toBeUndefined();
      }
    }
    for (const state of Object.values(US_STATE_CONFIGS)) {
      for (const key of ["abc-water-treatment", "abc-water-distribution"]) {
        const supported = waterPracticeRoutes.some(r => r.state === state.code && r.courseKey === key);
        expect(Boolean(usCourseHref(getCourseByKey(key)!, "practice", state.code))).toBe(supported);
        expect(Boolean(resolveUSStudyContext(key, state.code, "US"))).toBe(supported);
      }
    }
  });

  it("keeps every local exercise complete and distinct", () => {
    const prompts = new Set<string>();
    for (const route of waterPracticeRoutes) {
      const lesson = waterLesson(route);
      expect(lesson.sources.length).toBeGreaterThan(1);
      for (const source of lesson.sources) expect(new URL(source.url).protocol).toBe("https:");
      for (const unit of lesson.units) {
        expect(unit.example.steps.length).toBeGreaterThan(1);
        for (const q of unit.questions) {
          expect(new Set(q.choices).size).toBe(4);
          expect(q.choices[q.correct]).toBeTruthy();
          expect(q.explanation.trim().length).toBeGreaterThan(20);
          prompts.add(q.prompt);
        }
      }
    }
    expect(prompts.size).toBe(64);
  });
});

describe("State by state audit", () => {
  it("accounts for 200 selections and distinguishes reference guides, matches and gated editions", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-12-20T12:00:00Z"));
      const rows = auditUSCatalogue();
      expect(rows.every(r => r.listed === null)).toBe(true);
      expect(rows.filter(r => r.coverage === "match")).toHaveLength(67);
      expect(rows.filter(r => r.coverage === "independent")).toHaveLength(94);
      expect(rows.filter(r => r.coverage === "guided")).toHaveLength(4);
      const editions = rows.filter(r => r.coverage === "edition");
      expect(editions).toHaveLength(35);
      expect(new Set(editions.map(r => r.code)).size).toBe(24);
    } finally { vi.useRealTimers(); }
  });
  it("rejects an inventory error even alongside otherwise usable product data", () => {
    const result = { data: { json: { products: [{ key: "abc-water-distribution", questionCount: 500 }] } } };
    expect(readAvailability(JSON.stringify({ result })).get("abc-water-distribution")).toBe(500);
    for (const error of [{ code: -32603 }, null, false]) {
      expect(() => readAvailability(JSON.stringify({ result, error }))).toThrow(/inventory response/i);
    }
  });

  it("compares explicit inventory and rejects bad feeds", () => {
    const feed = (keys: string[], count = 250) => JSON.stringify({ result: { data: { json: {
      products: keys.map(key => ({ key, questionCount: count })),
    } } } });
    for (const invalid of ["{}", feed([]), feed(["x"], 0), feed(["x","x"])]) {
      expect(() => readAvailability(invalid)).toThrow();
    }
    const rows = auditUSCatalogue(readAvailability(feed(["abc-water-distribution"])));
    expect(rows.filter(r => r.listed).map(r => r.code).sort()).toEqual(["NH", "VA"]);
  });
});

import { describe, expect, it } from "vitest";
import { US_STATE_CONFIGS, matchedUSCourses, usCatalogueCourses, usCourseHref } from "@shared/usExamRouting";
import { usCataloguePassHref, usCatalogueProduct } from "./usCoursePass";
import { alaskaPondHref, resolveWastewaterLesson, wastewaterLesson } from "./usWastewaterLesson";
import { purchasedCourseNavigation } from "../pages/accountAccess";

const query = (href: string) => new URL(href, "https://echelonpass.com").searchParams;

describe("US wastewater study links and verified purchase returns", () => {
  for (const code of ["AZ", "AK", "TX"] as const) {
    const state = US_STATE_CONFIGS[code];
    for (const stream of ["wastewater-treatment", "wastewater-collection"]) {
      const courses = usCatalogueCourses(state, stream);
      it(code + " " + stream + " has a unique lesson for each pass", () => {
        expect(courses).toHaveLength(code === "TX" && stream === "wastewater-collection" ? 3 : 4);
        const grades = courses.map(course => {
          const link = wastewaterLesson(state, course)!;
          const plan = resolveWastewaterLesson(query(link.href));
          if (!plan || plan.kind === "pond") throw new Error(link.href);
          expect(plan.course.courseKey).toBe(course.courseKey);
          expect(plan.state.code).toBe(code);
          expect(plan.stream).toBe(stream);
          expect(plan.kind).toBe(code === "TX" ? "texas" : "wpi");
          expect(usCatalogueProduct(course)?.key).toBe(course.productKey);
          const pass = query(usCataloguePassHref(plan.course, plan.state));
          expect(pass.get("state")).toBe(code);
          expect(pass.get("usProduct")).toBe(course.productKey);
          const purchase = purchasedCourseNavigation(course.productKey, "echelonpass.com", code);
          expect(purchase?.links.map(item => item.path)).toEqual([
            usCourseHref(course, "practice", code), usCourseHref(course, "mock", code),
          ]);
          return plan.grade;
        });
        const expected = code !== "TX" ? [1, 2, 3, 4] : stream === "wastewater-treatment"
          ? ["D", "C", "B", "A"] : ["I", "II", "III"];
        expect(grades).toEqual(expected);
      });
    }
    it(code + " leaves drinking water courses alone", () => {
      for (const course of usCatalogueCourses(state).filter(item => item.track.startsWith("water-"))) {
        expect(wastewaterLesson(state, course)).toBeUndefined();
      }
    });
  }

  it("does not take a payment or infer a WPI grade for the separate Alaska pond exam", () => {
    const pond = resolveWastewaterLesson(query(alaskaPondHref));
    expect(pond?.kind).toBe("pond");
    expect(pond).not.toHaveProperty("course");
    expect(pond).not.toHaveProperty("grade");
  });

  it.each([
    alaskaPondHref + "&usProduct=wpi-class1-wastewater",
    alaskaPondHref + "&grade=1", alaskaPondHref + "&state=AZ",
    alaskaPondHref + "&lesson=wwsp", alaskaPondHref + "&stream=wastewater-collection",
    alaskaPondHref.replace("AK", "AZ"), alaskaPondHref.replace("treatment", "collection"),
    alaskaPondHref + "&province=NS", alaskaPondHref + "&country=CA",
    alaskaPondHref.replace("wwsp", "tx-wastewater-d"), alaskaPondHref.replace("wwsp", "wpi-class1-water-coll"),
    alaskaPondHref.replace("wwsp", "wpi-class1-water"), alaskaPondHref.replace("wwsp", "unknown"),
    "/us/courses?lesson=wwsp", "/us/courses?state=TX&stream=wastewater-treatment&lesson=tx-wastewater-collection-i",
  ])("rejects stale or ambiguous lesson URL %s", href => {
    expect(resolveWastewaterLesson(query(href))).toBeUndefined();
  });

  it("never uses another jurisdiction’s session metadata to select a course", () => {
    const key = "wpi-class1-water-coll";
    for (const [host, state] of [["echelonpass.com", "TX"], ["echelonpass.com", "unknown"], ["echeloninstitute.ca", "AZ"]]) {
      expect(purchasedCourseNavigation(key, host, state)).toEqual(purchasedCourseNavigation(key, host));
    }
  });
});

describe("state-specific WPI study plans", () => {
  it.each([["NV", 7], ["GA", 4], ["SC", 6], ["OR", 8], ["VA", 4], ["MS", 4]] as const)("preserves all %s grade and stream combinations", (code, count) => {
    const state = US_STATE_CONFIGS[code];
    const courses = matchedUSCourses(state).filter(c => c.track.startsWith("wastewater-"));
    expect(courses).toHaveLength(count);
    for (const course of courses) {
      const lesson = wastewaterLesson(state, course)!;
      const params = query(lesson.href);
      const plan = resolveWastewaterLesson(params);
      if (plan?.kind !== "wpi") throw new Error(lesson.href);
      expect(plan.regional).toBe(true);
      expect(plan.course.courseKey).toBe(course.courseKey);
      expect(plan.stream).toBe(course.track);
      expect(plan.state.code).toBe(code);
      expect(usCatalogueProduct(course)?.key).toBe(course.productKey);
      expect(query(usCataloguePassHref(plan.course, state)).get("usProduct")).toBe(course.productKey);
      expect(query(usCourseHref(course, "formula", code)!).get("course")).toBe(course.courseKey);
      params.set("stream", course.track === "wastewater-treatment" ? "wastewater-collection" : "wastewater-treatment");
      expect(resolveWastewaterLesson(params)).toBeUndefined();
    }
  });
  it.each([["NV", 1], ["GA", 2], ["SC", 2], ["SC", 3]])("does not sell an unconfirmed treatment class for %s", (state, grade) => {
    const params = new URLSearchParams(`state=${state}&stream=wastewater-treatment&lesson=wpi-class${grade}-wastewater`);
    expect(resolveWastewaterLesson(params)).toBeUndefined();
  });
});

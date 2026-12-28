import { describe, expect, it } from "vitest";
import { chooseQuick10Course, isQuick10Eligible, legacyQuick10Redirect, nextStepHref, quick10Href } from "./nextStepHref";
import { getCourseByKey } from "@shared/courseRegistry";
import { dualStreamWaterState, sharedUSCourses, usCourseHref } from "@shared/usExamRouting";
import { getPracticeGuidePath } from "./practiceResources";
import { usPracticeScope } from "./usPracticeScope";
import { distributionPracticeHref } from "@shared/funnelNavigation";
import { dashboardStudyHref } from "./courseNavigation";

const water = { courseKey: "class1-water", quizPath: "/class1-water", mockExamPath: "/class1-water-mock" };

describe("nextStepHref", () => {
  it("sends each suggestion straight to its activity", () => {
    expect(nextStepHref({ type: "quick-10" }, water)).toBe("/quick-10?course=class1-water");
    expect(nextStepHref({ type: "question-of-the-day" }, water)).toBe("/quick-10?course=class1-water&questions=1");
    expect(nextStepHref({ type: "missed-questions" }, water)).toBe("/class1-water?mode=missed");
    expect(nextStepHref({ type: "mock-exam" }, water)).toBe("/class1-water-mock");
  });

  it("opens practice on the weakest topic, with the topic name safely encoded", () => {
    expect(nextStepHref({ type: "topic-practice", module: "Storage" }, water)).toBe("/class1-water?module=Storage");
    expect(nextStepHref({ type: "topic-practice", module: "Pumps & Motors / Drives" }, water)).toBe("/class1-water?module=Pumps%20%26%20Motors%20%2F%20Drives");
  });

  it("keeps the US study context for a US learner and leaves Ontario links alone", () => {
    const us = { courseKey: "us-class1-water", quizPath: "/us-class1-water", mockExamPath: "/us-class1-water-mock" };
    const withContext = nextStepHref({ type: "quick-10" }, us, "?country=US");
    expect(withContext).toContain("country=US");
    expect(withContext).toContain("course=us-class1-water");
    expect(nextStepHref({ type: "quick-10" }, water, "?country=US")).toBe("/quick-10?course=class1-water");
  });
});

describe("quick10Href", () => {
  it("carries the course and, optionally, a one-question limit", () => {
    expect(quick10Href("oit")).toBe("/quick-10?course=oit");
    expect(quick10Href("oit", "", 1)).toBe("/quick-10?course=oit&questions=1");
  });
});

describe("legacyQuick10Redirect", () => {
  it("sends an old ?mode=quick10 link to the Quick 10 screen for that course", () => {
    expect(legacyQuick10Redirect("quick10", "class1-water")).toBe("/quick-10?course=class1-water");
  });
  it("leaves other modes, unknown courses and 309A alone", () => {
    expect(legacyQuick10Redirect("missed", "class1-water")).toBeNull();
    expect(legacyQuick10Redirect(null, "class1-water")).toBeNull();
    expect(legacyQuick10Redirect("quick10", "no-such-course")).toBeNull();
    expect(legacyQuick10Redirect("quick10", "electrician-309a")).toBeNull();
    expect(legacyQuick10Redirect("quick10", undefined)).toBeNull();
  });
});

describe("Quick 10 CTA eligibility", () => {
  it.each(["us-ww-treatment", "us-ww-collection"])("leaves %s in its edition workspace", key => {
    expect(isQuick10Eligible(key)).toBe(false);
    expect(chooseQuick10Course([key], [key, "class1-water"])).toBe("class1-water");
    expect(chooseQuick10Course([key], [key])).toBeNull();
    expect(legacyQuick10Redirect("quick10", key)).toBeNull();
  });
  it("does not let selected 309A override an eligible fallback", () => {
    expect(chooseQuick10Course(["electrician-309a", "class1-water"], ["class1-water"])).toBe("class1-water");
    expect(chooseQuick10Course(["electrician-309a"], ["class1-water"])).toBe("class1-water");
    expect(chooseQuick10Course(["electrician-309a"], [])).toBeNull();
    expect(isQuick10Eligible("electrician-309a")).toBe(false);
    expect(isQuick10Eligible("no-such-course")).toBe(false);
  });
});

describe("regional practice round trips", () => {
  const usHost = "echelonpass.com";
  const url = (href: string) => new URL(href, "https://" + usHost);

  it.each(["province=BC", "province=NS", "country=CA", "country=US&state=OR"])(
    "retains the selected pool across all shared courses from %s", search => {
      const shared = sharedUSCourses().filter(c => c.examFamily === "western");
      expect(shared).toHaveLength(14);
      for (const course of shared) {
        const key = course.courseKey;
        const source = search + "&accessToken=discard&returnTo=discard";
        const links = [
          quick10Href(key, source, "new"),
          legacyQuick10Redirect("quick10", key, source)!,
          nextStepHref({ type: "question-of-the-day" }, course, source),
          nextStepHref({ type: "missed-questions" }, course, source),
          nextStepHref({ type: "topic-practice", module: "Pumps & motors" }, course, source),
          nextStepHref({ type: "mock-exam" }, course, source),
        ];
        for (const link of links) {
          expect(link).not.toContain("discard");
          expect(url(link).search).toContain(search);
          for (const host of [usHost, "echeloninstitute.ca"]) {
            expect(usPracticeScope(key, url(link).search, host)).toBe(usPracticeScope(key, search, host));
          }
        }
        expect(url(links[4]).searchParams.get("module")).toBe("Pumps & motors");
      }
    },
  );

  it.each(["us-texas-class-d-water", "il-water-supply", "mn-water-supply", "ks-water-supply"])(
    "returns %s distribution learners to the same guide", key => {
      const course = getCourseByKey(key)!;
      const state = dualStreamWaterState(key);
      if (!state || state === "US") throw new Error("Expected a dual-stream state");
      const start = url(usCourseHref(course, "practice", state, "water-distribution")!);
      const quick = url(quick10Href(key, start.search, 1));
      expect(quick.searchParams.get("questions")).toBe("1");
      const links = [
        nextStepHref({ type: "missed-questions" }, course, quick.search),
        nextStepHref({ type: "topic-practice", module: "Pumps" }, course, start.search),
        dashboardStudyHref(course.quizPath, course, quick.search, usHost),
      ];
      for (const link of links) {
        const dest = url(link);
        expect(getPracticeGuidePath(dest.pathname, dest.search, usHost)).toContain("/distribution-guide?");
      }
      for (const suffix of ["&stream=water-treatment", "&country=US", "&province=ON", "&state=OR",
        "&course=another", "&usProduct=another", "&product=another", "&course=" + key + "&course=" + key]) {
        expect(url(quick10Href(key, start.search + suffix)).searchParams.has("stream")).toBe(false);
      }
      for (const target of ["/account", "/pricing", "/quick-10?course=another", "/dashboard?province=NS",
        "/dashboard?stream=water-treatment", "//example.com/dashboard", "/dashboard?state=OR"]) {
        expect(distributionPracticeHref(target, key, start.search)).toBeUndefined();
      }
      expect(url(quick10Href("class1-water", start.search)).searchParams.has("stream")).toBe(false);
    },
  );
});

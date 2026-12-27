import { courseProvinceHref } from "@shared/funnelNavigation";
import { expect, it } from "vitest";
import { getCourseByKey } from "@shared/courseRegistry";
import { lessonLink, planLink, studyRoute } from "@shared/equipmentStudy";
import { revisionTopics, type RevisionEvidence } from "@shared/revisionPlan";
import { revisionAction } from "@/components/RevisionPlan";
import { courseGamesShortcut, dashboardStudyHref, getCourseInteractiveHref } from "./courseNavigation";
import { guideNavigation } from "./guideNavigation";
import { practiceLabLink } from "./processLabLinks";

const topic = "Secondary clarification";
const at = Date.UTC(2026, 11, 26, 14);
const due = at + 72 * 60 * 60 * 1000;
const miss: RevisionEvidence = {
  topic, concept: "topic", firstAt: at, firstRight: false, lastMissAt: at, unresolvedMockMiss: false,
};
const unseen = { ...miss, firstAt: null, lastMissAt: null };
const params = (href: string) => new URL(href, "https://example.test").searchParams;

it.each(["AZ", "AK", "GA"])("keeps a %s clarifier miss in the same course through equipment, practice and a delayed check", state => {
  const key = "wpi-class1-wastewater";
  const course = getCourseByKey(key)!;
  const search = "country=US&state=" + state + "&session_id=private&answer=private";
  const process = practiceLabLink(search, course, course.quizPath, topic)!;
  expect(params(process).get("unit")).toBe("secondary");
  const bench = guideNavigation(params(process).toString(), "echelonpass.com").settlingLab;
  expect(params(bench).get("tab")).toBe("settling");
  const lesson = lessonLink(key, topic, undefined, search)!;
  expect(lesson.slug).toBe("circular-clarifier");
  const back = studyRoute(lesson.slug, "/class1-water", params(lesson.href).toString());
  expect(back.course?.courseKey).toBe(key);
  expect(back.topic).toBe(topic);
  const plan = planLink(key, back.topic, params(back.practice).toString());
  for (const href of [process, bench, lesson.href, back.practice, plan]) {
    expect(href).not.toContain("private");
    expect(params(href).get("state")).toBe(state);
  }
  expect(revisionTopics([miss, unseen], due - 1)[0].due).toBe(false);
  const action = revisionAction(english => english, course.quizPath, revisionTopics([miss, unseen], due))!;
  const practice = dashboardStudyHref(action.actionHref, course, params(plan).toString(), "echelonpass.com");
  expect(params(practice).get("revision")).toBe("fresh");
  expect(params(practice).get("topic")).toBe(topic);
  expect(params(practice).get("state")).toBe(state);
});

it("does not copy an unrelated, ambiguous or Canadian selection onto a study link", () => {
  const course = getCourseByKey("wpi-class1-wastewater")!;
  const path = course.quizPath + "?revision=fresh";
  const search = "country=US&state=AK";
  for (const query of ["country=US&state=NY", search + "&state=GA", search + "&province=ON", "state=AK"]) {
    expect(dashboardStudyHref(path, course, query, "echelonpass.com")).toBe(path);
  }
  expect(dashboardStudyHref(path, course, search, "echeloninstitute.ca")).toBe(path);
  expect(dashboardStudyHref("/pricing", course, search, "echelonpass.com")).toBe("/pricing");
  expect(dashboardStudyHref(path, undefined, search, "echelonpass.com")).toBe(path);
});

it.each(["province=AB", "country=CA", "country=US&state=GA&province=NS"])(
  "keeps shared practice Canadian through the lab and the review plan for %s", search => {
    const course = getCourseByKey("wpi-class1-wastewater")!;
    const lesson = lessonLink(course.courseKey, topic, undefined, search + "&token=private")!;
    const back = studyRoute(lesson.slug, "/class1-water", params(lesson.href).toString());
    const plan = planLink(course.courseKey, back.topic, params(back.practice).toString());
    for (const link of [lesson.href, back.practice, plan]) {
      expect(link).toContain(search.includes("NS") ? "province=NS" : search);
      expect(link).not.toMatch(/private|state=|country=US/);
    }
  },
);

it("only restores games context for the selected shared pass", () => {
  const key = "wpi-class1-wastewater";
  const path = "/courses/" + key + "/interactive";
  for (const market of ["country=CA", "province=AB", "country=US&state=AK"]) {
    expect(getCourseInteractiveHref(key, market + "&token=private")).toBe(path + "?" + market);
    expect(courseProvinceHref(path, key, params("/?" + market).get("province"), market)).toBe(path + "?" + market);
    expect(courseGamesShortcut(key, "course=" + key + "&" + market + "&token=private", "echelonpass.com")).toBe(path + "?" + market);
  }
  expect(courseGamesShortcut(key, "country=CA", "echelonpass.com", true)).toBe(path + "?country=CA");
  expect(courseGamesShortcut(key, "course=oit&country=CA", "echelonpass.com", true)).toBe(path);
  const hint = "billingCourse=" + key + "&country=US&state=AK";
  expect(courseGamesShortcut(key, hint, "echelonpass.com")).toBe(path + "?country=US&state=AK");
  expect(courseGamesShortcut(key, hint, "echeloninstitute.ca")).toBe(path);
  for (const search of [hint + "&course=oit", hint + "&state=OR", hint + "&billingCourse=" + key,
    "course=oit&country=US&state=AK", "country=US&state=AK", "course=" + key + "&country=US&state=NY"]) {
    expect(courseGamesShortcut(key, search, "echelonpass.com")).toBe(path);
  }
});

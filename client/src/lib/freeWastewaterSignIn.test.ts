import { expect, it } from "vitest";
import { safeCurrentDestination, signInHref } from "@shared/funnelNavigation";
import { US_STATE_CONFIGS, usCatalogueCourses } from "@shared/usExamRouting";
import { guidePracticeHref } from "@shared/usGuidePractice";
import { alaskaPondHref, resolveWastewaterLesson, wastewaterLesson } from "./usWastewaterLesson";
import { wastewaterGuide } from "./wastewaterGuides";
import { wastewaterStudy } from "./wastewaterStudy";

const scenarios: [string, string][] = [["pond", alaskaPondHref]];
for (const state of Object.values(US_STATE_CONFIGS)) {
  for (const stream of ["wastewater-collection", "wastewater-treatment"]) {
    const courses = usCatalogueCourses(state, stream);
    const guide = wastewaterGuide(state.code, stream);
    if (guide && !courses.length) scenarios.push(["local", `/us/courses?state=${state.code}&stream=${stream}`]);
    for (const course of courses) {
      const lesson = wastewaterLesson(state, course);
      if (lesson) scenarios.push([lesson.kind, lesson.href]);
    }
  }
}

it("covers all local wastewater sets and eligible lessons", () => {
  const counts = (kind: string) => scenarios.filter(([type]) => kind === type).length;
  expect([counts("local"), counts("pond"), counts("texas"), counts("wpi")]).toEqual([29, 1, 7, 49]);
});

it.each(scenarios)("preserves a free %s quiz and its originating guide through sign-in at %s", (kind, href) => {
  const search = href.split("?")[1];
  if (kind !== "local") expect(resolveWastewaterLesson(new URLSearchParams(search))?.kind).toBe(kind);
  expect(safeCurrentDestination(href + "&token=ignored&next=/account")).toBe(href);
  const quiz = guidePracticeHref(search);
  expect(signInHref(quiz + "&country=US&token=ignored&next=/account")).toBe("/account?next=" + encodeURIComponent(quiz));
  expect(safeCurrentDestination(quiz)).toBe(quiz);
});

it("does not turn a course list, NY grade picker or a mismatched local lesson into a quiz", () => {
  for (const state of Object.values(US_STATE_CONFIGS)) {
    for (const stream of ["wastewater-collection", "wastewater-treatment"]) {
      const courses = usCatalogueCourses(state, stream);
      const study = wastewaterStudy(state.code, stream, courses.length > 0);
      const quiz = guidePracticeHref(`state=${state.code}&stream=${stream}`);
      expect(safeCurrentDestination(quiz) === quiz, quiz)
        .toBe(!courses.length && (study?.kind === "local" || study?.kind === "regional"));
    }
  }
  for (const path of [
    "state=WA&stream=wastewater-treatment&lesson=wwsp",
    "state=AK&stream=wastewater-collection&lesson=wwsp",
    "state=TX&stream=wastewater-treatment&lesson=tx-wastewater-collection-i",
    "state=TX&stream=wastewater-collection&lesson=wpi-class1-water-coll",
    "state=AZ&stream=wastewater-treatment&lesson=tx-wastewater-d",
    "state=NV&stream=wastewater-treatment&lesson=wpi-class1-water-coll",
    "state=HI&stream=wastewater-treatment&lesson=unknown",
  ]) {
    const clean = safeCurrentDestination(guidePracticeHref(path));
    expect(clean).not.toMatch(/practice=|lesson=/);
  }
});

it.each([
  alaskaPondHref,
  "/us/courses?state=WA&stream=wastewater-collection",
  "/us/courses?state=TX&stream=wastewater-treatment&lesson=tx-wastewater-d",
  "/us/courses?state=VA&stream=wastewater-treatment&lesson=wpi-class1-wastewater",
])("drops ambiguous and foreign free-practice context for %s", href => {
  const quiz = href + "&practice=guide-1";
  for (const suffix of ["&state=WA", "&stream=wastewater-treatment", "&grade=I", "&lesson=unknown", "&product=oit",
    "&usProduct=us-ww-treatment", "&course=wpi-class1-wastewater", "&practice=guide-1", "&country=CA", "&province=ON",
    "&country=US&country=US"]) {
    expect(safeCurrentDestination(quiz + suffix), suffix).not.toMatch(/practice=|lesson=/);
  }
  expect(safeCurrentDestination(href + "&practice=guide-2")).not.toContain("practice=");
});

it("canonicalizes lower-case state codes on valid free practice returns only", () => {
  for (const query of [
    "state=wa&stream=wastewater-treatment",
    "state=ma&stream=wastewater-collection",
    "state=ct&stream=wastewater-collection&grade=IV",
  ]) {
    const quiz = guidePracticeHref(query);
    expect(safeCurrentDestination(quiz)).toBe(quiz.replace(/state=(..)/, (_, code) => "state=" + code.toUpperCase()));
    expect(safeCurrentDestination(quiz + "&state=MA")).not.toContain("practice=");
  }
});

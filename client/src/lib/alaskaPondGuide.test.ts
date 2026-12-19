import { expect, it } from "vitest";
import { matchedUSCourses, usCatalogueCourses, usLocalExamLabel, US_STATE_CONFIGS } from "@shared/usExamRouting";
import { alaskaPondHref, resolveWastewaterLesson } from "./usWastewaterLesson";
import { alaskaPondGuide as guide } from "./alaskaPondGuide";

it.each(["wastewater-treatment", "wastewater-collection"])(
  "keeps Alaska %s on four WPI classes without selling a pond or second Provisional seat",
  stream => {
    const alaska = US_STATE_CONFIGS.AK;
    const matched = matchedUSCourses(alaska, stream);
    expect(usCatalogueCourses(alaska, stream)).toEqual(matched);
    expect(matched.map(course => [course.classLevel, usLocalExamLabel(alaska, course)])).toEqual([
      [1, "Provisional or Level 1"], [2, "Level 2"], [3, "Level 3"], [4, "Level 4"],
    ]);
    expect(matched.every(course => course.track === stream && ["us-wpi", "western"].includes(course.examFamily))).toBe(true);
    const program = alaska.programs.find(entry => entry.stream === stream)!;
    expect(program.examSystem).toBe(stream === "wastewater-treatment" ? "mixed" : "wpi-standardized");
    expect(program.sources.some(source => new URL(source.url).host === "www.akleg.gov")).toBe(true);
  }
);

it("resolves the pond guide only for Alaska treatment and never supplies a paid course", () => {
  const query = new URL(alaskaPondHref, "https://example.test").searchParams;
  const lesson = resolveWastewaterLesson(query);
  expect(lesson).toMatchObject({ kind: "pond", state: { code: "AK" } });
  expect(lesson).not.toHaveProperty("course");
  for (const [key, value] of [
    ["state", "AZ"], ["stream", "wastewater-collection"],
    ["usProduct", "wpi-class1-wastewater"], ["country", "CA"],
  ]) {
    const wrongRoute = new URLSearchParams(query);
    wrongRoute.set(key, value);
    expect(resolveWastewaterLesson(wrongRoute)).toBeUndefined();
  }
});

it("distinguishes DEC’s WWSP credential from WPI and from approved training", () => {
  expect(guide.scope).toMatch(/free practice/i);
  expect(guide.scope).toMatch(/no DEC training credit/);
  expect(guide.eligibility).toContain("three months");
  expect(guide.sources.map(source => new URL(source.url).origin)).toEqual(expect.arrayContaining([
    "https://dec.alaska.gov", "https://www.akleg.gov", "https://www.epa.gov",
  ]));
  expect(guide.sources.some(source => source.url.endsWith("/wastewater-stabilization-ponds/"))).toBe(true);
});

it("pairs every WWSP question with one topic and a usable four-choice review", () => {
  expect(guide.questions.length).toBeGreaterThanOrEqual(8);
  expect(guide.topics).toHaveLength(guide.questions.length);
  expect(new Set(guide.questions.map(item => item.prompt)).size).toBe(guide.questions.length);
  guide.questions.forEach((item, index) => {
    expect(guide.topics[index].trim()).toBeTruthy();
    expect(new Set(item.choices.map(choice => choice.trim())).size).toBe(4);
    expect(item.choices[item.correct]?.trim()).toBeTruthy();
    expect(item.explanation.length).toBeGreaterThan(25);
  });
});

it("keys the Alaska scope and calculation cases to the correct answers", () => {
  function answer(topic: string) {
    const item = guide.questions[guide.topics.indexOf(topic)];
    return item.choices[item.correct];
  }
  expect(answer("System classification")).toMatch(/28-point.+only unaerated/);
  expect(answer("Who the rules cover")).toMatch(/intended use.+500/i);
  expect(answer("Certification requirements")).toMatch(/approved by DEC/);
  expect(answer("Hydraulic detention")).toBe(`${1_800_000 / 90_000} days`);
  expect(answer("Freeboard")).toBe(`${(109 - 106.8).toFixed(1)} ft`);
});

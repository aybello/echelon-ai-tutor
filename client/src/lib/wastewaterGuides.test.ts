import { expect, it } from "vitest";
import { matchedUSCourses, usCatalogueCourses, US_STATE_CONFIGS } from "@shared/usExamRouting";
import { getCourseByKey } from "@shared/courseRegistry";
import { wastewaterGuide, wastewaterGuides } from "./wastewaterGuides";
import { wastewaterStudy } from "./wastewaterStudy";
import { californiaPracticeScoring, independentWastewaterScope } from "./usWastewaterScope";

const snapshot = new Date("2026-12-18T12:00:00Z");

it("offers a scoped study route for each of 100 wastewater selections without inventing a course", () => {
  const counts = { matched: 0, independent: 0, ny: 0, regional: 0, local: 0 };
  for (const state of Object.values(US_STATE_CONFIGS)) {
    for (const stream of ["wastewater-treatment", "wastewater-collection"]) {
      const courses = usCatalogueCourses(state, stream, snapshot);
      const study = wastewaterStudy(state.code, stream, courses.length > 0);
      const guide = wastewaterGuide(state.code, stream);
      if (courses.length) {
        counts[matchedUSCourses(state, stream, snapshot).length ? "matched" : "independent"]++;
        expect(guide).toBeUndefined();
        if (study) {
          expect(["NH", "VT"]).toContain(state.code);
          expect(study.kind).toBe("regional");
        }
      } else {
        expect(study?.href).toContain(`state=${state.code}&stream=${stream}`);
        counts[study!.kind]++;
        if (study!.kind === "local") expect(guide?.state).toBe(state.code);
        else expect(guide).toBeUndefined();
      }
    }
    expect(wastewaterStudy(state.code, "water-treatment", false)).toBeUndefined();
  }
  expect(counts).toEqual({ matched: 19, independent: 46, local: 29, regional: 4, ny: 2 });
});

it("requires distinct, source-linked guides with complete explanations and one keyed answer", () => {
  const prompts = new Set<string>();
  expect(wastewaterGuides).toHaveLength(29);
  for (const guide of wastewaterGuides) {
    expect(guide.source.url).toMatch(/^https:\/\//);
    expect(guide.questions).toHaveLength(3);
    expect(guide.nextStep.length).toBeGreaterThan(20);
    for (const question of guide.questions) {
      prompts.add(question.prompt);
      expect(new Set(question.choices).size).toBe(4);
      expect(question.choices[question.correct]).toBeTruthy();
      expect(question.explanation.length).toBeGreaterThan(25);
    }
  }
  expect(prompts.size).toBe(87);
  expect(wastewaterGuide("MI", "wastewater-collection")?.status).toBe("future");
  expect(wastewaterGuide("WA", "wastewater-collection")?.status).toBe("voluntary");
  expect(wastewaterGuide("NE", "wastewater-collection")).toMatchObject({
    status: "voluntary", scope: expect.stringMatching(/NWEA.*ABC.*Title 197/),
    source: { url: expect.stringMatching(/nebwea.org/) },
  });
  expect(wastewaterGuide("WA", "wastewater-treatment")?.status).toBe("state");
  expect(wastewaterGuide("HI", "wastewater-collection")?.status).toBe("unconfirmed");
});

it("keeps the independent study descriptions tied to existing wastewater banks", () => {
  for (const key of Object.keys(independentWastewaterScope)) {
    const course = getCourseByKey(key);
    expect(course?.track, key).toMatch(/^wastewater-/);
    expect(course?.examFamily, key).toBe("us-state");
  }
});

it("distinguishes California practice targets from the state math minimum", () => {
  for (const grade of ["i", "iv", "v"]) {
    expect(californiaPracticeScoring("ca-wastewater-treatment-" + grade)).toContain("half the math points");
  }
  expect(californiaPracticeScoring("ca-wastewater-treatment")).toBeUndefined();
  expect(californiaPracticeScoring("ca-wastewater-collection-csm1")).toBeUndefined();
});

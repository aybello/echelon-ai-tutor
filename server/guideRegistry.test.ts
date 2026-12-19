import { describe, expect, it } from "vitest";
import { GUIDE_REGISTRY, GUIDE_STEPS, getPracticeHref, getPracticePath } from "../client/src/lib/guideRegistry";

import { GUIDE_CHECKS } from "../client/src/lib/guideChecks";
import { guideNavigation } from "../client/src/lib/guideNavigation";
import { getAllCourses } from "../shared/courseRegistry";
import { STEPS } from "../client/src/lib/processData";
import { WW_STEPS } from "../client/src/lib/wastewaterData";
import { DIST_STEPS } from "../client/src/lib/distributionData";
import { COLL_STEPS } from "../client/src/lib/collectionData";

describe("Process Guides registry", () => {
  it("contains the seven approved guide products with unique routes", () => {
    expect(GUIDE_REGISTRY).toHaveLength(7);
    expect(new Set(GUIDE_REGISTRY.map((guide) => guide.id)).size).toBe(7);
    expect(new Set(GUIDE_REGISTRY.map((guide) => guide.route)).size).toBe(7);
    expect(GUIDE_REGISTRY.every((guide) => guide.stepCount > 0)).toBe(true);
  });

  it("routes Ontario levels to the correct stream-specific practice course", () => {
    expect(getPracticePath("water-treatment", "ontario", "oit")).toBe("/quiz");
    expect(getPracticePath("wastewater-treatment", "ontario", "oit")).toBe("/oit-ww");
    expect(getPracticePath("water-treatment", "ontario", "3")).toBe("/class3-water");
    expect(getPracticePath("wastewater-treatment", "ontario", "2")).toBe("/class2-ww");
    expect(getPracticePath("water-distribution", "ontario", "4")).toBe("/class4-water-dist");
    expect(getPracticePath("wastewater-collection", "ontario", "1")).toBe("/class1-wastewater-coll");
  });

  it("routes WPI levels to the correct stream-specific practice course", () => {
    expect(getPracticePath("water-treatment", "wpi", "1")).toBe("/wpi-class1-water");
    expect(getPracticePath("wastewater-treatment", "wpi", "2")).toBe("/wpi-class2-wastewater");
    expect(getPracticePath("water-distribution", "wpi", "3")).toBe("/wpi-class3-water-dist");
    expect(getPracticePath("wastewater-collection", "wpi", "4")).toBe("/wpi-class4-water-coll");
  });

  it("normalizes an old OIT preference to Class I when the learner switches to WPI", () => {
    expect(getPracticePath("water-treatment", "wpi", "oit")).toBe("/wpi-class1-water");
  });

  it("connects every real guide step to one distinct, explanation-backed local check", () => {
    const prompts = new Set<string>();
    const sequences = {
      "drinking-water": STEPS, "wastewater-treatment": WW_STEPS,
      "water-distribution": DIST_STEPS, "wastewater-collection": COLL_STEPS,
    };
    for (const [id, steps] of Object.entries(sequences)) {
      expect(Object.entries(GUIDE_STEPS[id as keyof typeof sequences]).map(([key, step]) => [key, step.label]))
        .toEqual(steps.map(step => [step.id, step.label]));
    }
    for (const guide of GUIDE_REGISTRY) {
      const entries = Object.keys(GUIDE_STEPS[guide.id]);
      expect(entries).toHaveLength(guide.stepCount);
      expect(Object.keys(GUIDE_CHECKS[guide.id])).toEqual(entries);
      for (const id of entries) {
        const check = GUIDE_CHECKS[guide.id][id];
        expect(new Set(check.choices).size).toBe(4);
        expect(check.choices[check.correct]).toBeTruthy();
        expect(check.explanation.length).toBeGreaterThan(30);
        prompts.add(check.prompt);
      }
    }
    expect(prompts.size).toBe(41);
  });

  it("keeps the requested family and stream for all 34 Canadian practice destinations", () => {
    const banks = new Set<string>();
    for (const guide of GUIDE_REGISTRY) for (const jurisdiction of ["ontario", "wpi"] as const) {
      for (const level of ["oit", "1", "2", "3", "4"] as const) {
        const path = getPracticePath(guide.stream, jurisdiction, level);
        const course = getAllCourses().find(c => c.isActive && c.quizPath === path)!;
        banks.add(course.questionBankKey);
        expect(course.examFamily).toBe(jurisdiction === "wpi" ? "western" : "ontario");
        if (level !== "oit") {
          expect(course.classLevel).toBe(Number(level));
          expect(course.track).toBe(guide.stream);
        }
      }
    }
    expect(banks.size).toBe(34);
  });

  it("uses exact available chapter names, distinct from diagnostic topic filters", () => {
    for (const [guide, step, path, module] of [
      ["drinking-water", "coagulation", "/class1-water", "Coagulation & Flocculation"],
      ["water-distribution", "storage", "/class2-water-dist", "Processes"],
      ["wastewater-treatment", "disinfection", "/class1-ww", "Disinfection"],
      ["wastewater-collection", "liftstation", "/wpi-class2-water-coll", "Lift Station Operation & Maintenance"],
      ["wastewater-collection", "liftstation", "/wpi-class1-water-coll", "Lift Station Operation and Maintenance"],
      ["wastewater-collection", "liftstation", "/oit-ww", "Pumping & Hydraulics"],
    ] as const) {
      const link = new URL(getPracticeHref(guide, step, path, ["Safety", module]), "https://guide.test");
      expect(link.pathname).toBe(path);
      expect(Object.fromEntries(link.searchParams)).toEqual({ module, source: "process-guides" });
    }
  });

  it("falls back to the whole course when an exact module is missing or unverified", () => {
    expect(getPracticeHref("water-distribution", "storage", "/class2-water-dist"))
      .toBe("/class2-water-dist?source=process-guides");
    expect(getPracticeHref("pumping-systems", "curves", "/class1-water", ["Sedimentation"]))
      .toBe("/class1-water?source=process-guides");
  });

  it("keeps validated US finder context through guide, step and bank links", () => {
    const { link } = guideNavigation("?country=US&state=GA&stream=wastewater-treatment&unrelated=ignore");
    expect(link("/wastewater", true, "primary")).toBe("/wastewater?state=GA&stream=wastewater-treatment&country=US&resume=1&step=primary");
    expect(guideNavigation("?state=GA").link("/guides")).toBe("/guides");
    expect(guideNavigation("?state=bad", "echelonpass.com").link("/guides")).toBe("/guides?country=US");
    expect(getPracticeHref("wastewater-treatment", "primary", "/wpi-class1-wastewater?country=US&state=GA", ["Treatment Process"]))
      .toBe("/wpi-class1-wastewater?country=US&state=GA&source=process-guides&module=Treatment+Process");
  });
});

import { describe, expect, it } from "vitest";
import { paTestsFor } from "@shared/pennsylvaniaSession";
import {
  pennsylvaniaPartOne,
  pennsylvaniaStudyHref,
  pennsylvaniaStudySelection,
  pennsylvaniaTechnologies,
} from "@shared/pennsylvaniaTechnology";
import { pennsylvaniaCases, pennsylvaniaReferences, workbookHref } from "./PennsylvaniaTechnologyCases";

describe("Pennsylvania wastewater treatment study", () => {
  it("preserves the Part I identity and DEP technology numbers", () => {
    expect(paTestsFor(pennsylvaniaPartOne)).toEqual(["wastewater"]);
    expect(pennsylvaniaTechnologies.map(({ id, subclass }) => [id, subclass]))
      .toEqual([["activated-sludge", 1], ["fixed-film", 2], ["ponds", 3]]);
    for (const technology of pennsylvaniaTechnologies) {
      const url = new URL(pennsylvaniaStudyHref(technology.id), "https://study.example");
      expect(url.pathname).toBe("/us/practice/pa-wastewater-treatment-part1-general");
      expect(pennsylvaniaStudySelection(url.search)).toEqual(technology);
    }
    for (const search of ["", "technology=collection", "state=OH&technology=ponds",
      "country=CA&technology=ponds", "technology=ponds&technology=fixed-film"]) {
      expect(pennsylvaniaStudySelection(search)).toBeUndefined();
    }
  });

  it("uses consistent units and the right denominator", () => {
    expect(pennsylvaniaCases["activated-sludge"].calculation.result(300, 2000)).toBe(150);
    expect(pennsylvaniaCases["fixed-film"].calculation.result(0.8, 4000)).toBe(200);
    expect(pennsylvaniaCases.ponds.calculation.result(3, 0.1)).toBe(30);
  });

  it("links every worked case directly to the relevant Pennsylvania resources", () => {
    const questions = new Set<string>();
    const modules = new Set<number>();
    for (const track of Object.values(pennsylvaniaCases)) {
      expect(track.cases.length).toBeGreaterThanOrEqual(4);
      for (const item of track.cases) {
        expect(questions.has(item.question)).toBe(false);
        questions.add(item.question);
        expect(item.modules.length).toBeGreaterThan(0);
        for (const number of item.modules) {
          modules.add(number);
          expect(workbookHref(number)).toMatch(/^https:\/\/files\.dep\.state\.pa\.us\/Water\/BSDW\/OperatorCertification\/TrainingModules\/[^ ]+\.pdf$/);
        }
      }
    }
    expect([...modules].sort((a,b) => a-b)).toEqual([6,8,12,15,16,17,18,19,20,21]);
    for (const [, url] of pennsylvaniaReferences) {
      expect(["www.pa.gov", "files.dep.state.pa.us", "www.pacodeandbulletin.gov"]).toContain(new URL(url).hostname);
    }
  });
});

import { describe, expect, it } from "vitest";
import { chemicals, equipment } from "@shared/dosingLesson";
import { dosingQuestions } from "./questions";
describe("dosing practice", () => {
  it.each(chemicals)("includes %s in both standard and Quick 10", chemical => {
    const count = (n: number) =>
      dosingQuestions.slice(0, n).filter(q => q.step === chemical).length;
    expect(count(10)).toBe(2);
    expect(count(20)).toBe(4);
  });
  it("links unique explanations to valid station parts and choices", () => {
    expect(new Set(dosingQuestions.map(q => q.question.prompt)).size).toBe(20);
    for (const { part, question: q } of dosingQuestions) {
      expect(equipment[part]).toBeDefined();
      expect(new Set(q.choices).size).toBe(4);
      expect(q.choices[q.correct]).toBeTruthy();
      expect(q.explanation.length).toBeGreaterThan(40);
    }
  });
});

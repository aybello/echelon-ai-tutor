import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { svi } from "@shared/settling";
import { settlingQuestions } from "./questions";

const quick = settlingQuestions.slice(0, 10);
const answer = (fragment: string, pool = settlingQuestions) => {
  const matching = pool.filter(q => q.prompt.includes(fragment));
  expect(matching).toHaveLength(1);
  const question = matching[0];
  return question.choices[question.correct];
};

describe("activated sludge settling practice", () => {
  it("provides distinct four-choice questions and useful explanations", () => {
    expect(settlingQuestions).toHaveLength(20);
    expect(new Set(settlingQuestions.map(q => q.prompt)).size).toBe(20);
    expect(new Set(settlingQuestions.map(q => q.explanation)).size).toBe(20);
    for (const q of settlingQuestions) {
      const choices = q.choices.map(s => s.trim().toLowerCase());
      expect(choices).toHaveLength(4);
      expect(new Set(choices).size).toBe(4);
      expect(choices.every(Boolean)).toBe(true);
      expect(choices[q.correct]).toBeTruthy();
      expect(q.explanation.length).toBeGreaterThan(80);
    }
  });

  it("balances keys and limits answer-length clues in both sessions", () => {
    for (const pool of [quick, settlingQuestions]) {
      const counts = [0, 1, 2, 3].map(
        k => pool.filter(q => q.correct === k).length
      );
      expect(counts.sort()).toEqual(
        pool.length === 10 ? [2, 2, 3, 3] : [5, 5, 5, 5]
      );
      const longest = pool.filter(q =>
        q.choices.every(
          (v, k) => k === q.correct || v.length < q.choices[q.correct].length
        )
      );
      expect(longest.length / pool.length).toBeLessThanOrEqual(0.35);
    }
  });

  it("uses 30-minute volumes and the correct solids basis in Quick 10", () => {
    expect(answer("540 mL after 10 minutes", quick)).toBe(
      svi(330, 3000) + " mL/g"
    );
    expect(answer("each settle to 360 mL", quick)).toBe(
      "A " + svi(360, 2400) + " mL/g · B " + svi(360, 3600) + " mL/g"
    );
    expect(answer("125 mL/g and MLSS", quick)).toBe(125 * 2.8 + " mL");
  });

  it("distinguishes observations and avoids making a control decision from SVI alone in Quick 10", () => {
    expect(answer("810 mL", quick)).toContain("then slows");
    expect(answer("tiny, distinct flocs", quick)).toContain("pin floc");
    expect(answer("fluffy layer", quick)).toContain("consistent with bulking");
    expect(answer("clumps lift", quick)).toContain("Gas may");
    expect(answer("storm", quick)).toContain("clarifier flow");
    expect(answer("145 mL/g", quick)).toContain("Plant A");
    expect(answer("return activated sludge", quick)).toContain("Blanket depth");
  });

  it("checks changes over time, the MLSS denominator and actual discharge mass", () => {
    expect(answer("680 mL")).toBe((680 - 380) / (15 - 5) + " mL/min");
    expect(answer("315 mL in 30 minutes")).toBe(svi(315, 3500) + " mL/g");
    expect(answer("volume of 420 mL")).toBe(
      ((420 / 140) * 1000).toLocaleString("en-CA") + " mg/L"
    );
    expect(svi(250, 2500)).toBe(svi(350, 3500));
    expect(answer("On Monday")).toBe(
      "It stayed at " + svi(250, 2500) + " mL/g"
    );
    expect(answer("Daily discharge")).toBe(
      "It rises by " + ((12000 - 8000) * 10) / 1000 + " kg/d"
    );
  });

  it("keeps the companion formula sheets free of fixed SVI diagnoses and automatic RAS rules", () => {
    for (const name of ["Formulas", "FormulasWW1", "FormulasWW2"]) {
      const sheet = readFileSync("client/src/pages/" + name + ".tsx", "utf8");
      expect(sheet).toContain("Sludge Volume Index");
      expect(sheet).not.toMatch(
        /SVI\s*[<>]|Higher SVI requires higher RAS|Good settling: SVI/
      );
      if (name !== "Formulas")
        expect(sheet).toContain("settled-volume approximation");
    }
  });
});

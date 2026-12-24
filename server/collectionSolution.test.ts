import { readFileSync } from "node:fs";
import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import StepSolution from "../client/src/components/StepSolution";
import { PracticeFeedback } from "../client/src/components/PracticeQuiz";
import { parseLearnerQuestions } from "./routers/quizRouter";
import { collectionSolution } from "./collectionSolution";

vi.mock("./db", () => ({ getDb: vi.fn() }));

type Stored = Parameters<typeof parseLearnerQuestions>[0][number];
type Source = Omit<Stored, "id" | "tip" | "options"> & {
  options: string[];
  calculationExpression?: string;
};

describe("legacy US collection worked solutions", () => {
  beforeAll(() => vi.stubGlobal("React", React));
  afterAll(() => vi.unstubAllGlobals());

  it.each(["co", "ia", "mo", "ms", "vt"])("renders the correct squares for every affected %s item", state => {
    const bank = state + "-wastewater-collection";
    const rows: Source[] = JSON.parse(readFileSync("content/us-banks/" + bank + "/questions/bank-250.json", "utf8"));
    const affected = rows.filter(row => row.calculationExpression?.includes("**2"));
    expect(affected).toHaveLength(17);
    for (const row of affected) {
      const source = Object.freeze({ ...row, id: row.questionNum, options: JSON.stringify(row.options), tip: null });
      const [view] = parseLearnerQuestions([source]);
      const expected = row.calculationExpression!.replaceAll("**2", "²").replaceAll("*", " × ").replaceAll("/", " ÷ ");
      expect(view.steps?.[1].c).toBe(expected);
      expect(view.explanation).toContain(expected);
      expect(view.correctIndex).toBe(row.correctIndex);
      expect(view.options).toEqual(row.options);
      expect(view.steps?.[2].c).toBe(row.options[row.correctIndex]);
      const html = renderToStaticMarkup(createElement(PracticeFeedback, {
        selected: 0, answerKey: view.correctIndex, answer: view.options[view.correctIndex],
        explanation: view.explanation,
      }, createElement(StepSolution, { steps: view.steps })));
      expect(html.split(expected)).toHaveLength(3);
      expect(html).not.toContain("×  ×");
      expect(source.explanation).toContain("×  ×");
    }
  });

  it("does not reinterpret other banks, numbers, or ordinary products", () => {
    const legacy = "0.785 × 1.25 ×  × 2 × 2.2";
    const steps = [{ l: "Substitute stated values", c: legacy }];
    expect(collectionSolution("ia-water-treatment", 198, legacy, steps)).toEqual({ explanation: legacy, steps });
    expect(collectionSolution("ia-wastewater-collection", 398, legacy, steps)).toEqual({ explanation: legacy, steps });
    const product = "0.785 × 1.25 × 2 × 2.2";
    expect(collectionSolution("ia-wastewater-collection", 198, product).explanation).toBe(product);
  });
});

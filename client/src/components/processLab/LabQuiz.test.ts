import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, it, expect, vi } from "vitest";
import {
  lessonFor,
  paths,
  type PathKey,
  type UnitId,
} from "@shared/processLab";
import { parts } from "@shared/processParts";
import USGuideQuiz from "@/pages/USGuideQuiz";
import LabQuiz, { labQuestions } from "./LabQuiz";

vi.mock("@/pages/USGuideQuiz", () => ({ default: () => null }));
beforeAll(() => vi.stubGlobal("React", React));
afterAll(() => vi.unstubAllGlobals());

describe.each([false, true])("operator lab, US units %s", us => {
  it.each(Object.keys(paths) as PathKey[])(
    "covers all %s stages in both passes",
    plant => {
      const rows = labQuestions(plant, us);
      expect(rows.map(r => r.unit)).toEqual([...paths[plant], ...paths[plant]]);
      expect(new Set(rows.map(r => r.question.prompt)).size).toBe(rows.length);
      expect(new Set(rows.map(r => r.unit + r.part)).size).toBe(rows.length);
      for (const { unit, part, question } of rows) {
        expect(parts[unit][part]?.[0]).toBeTruthy();
        expect(new Set(question.choices).size).toBe(4);
        expect(question.choices[question.correct]).toBeTruthy();
        expect(question.explanation.length).toBeGreaterThan(45);
        const copy = JSON.stringify(question);
        expect(copy).not.toMatch(us ? /m³|m²|m\/day|L\/s/ : /gal\/|ft²/);
      }
    }
  );

  it("checks the worked flow results independently in plant and field questions", () => {
    const answer = (plant: PathKey, unit: UnitId) => {
      const row = labQuestions(plant, us).find(q => q.unit === unit)!;
      return row.question.choices[row.question.correct];
    };
    expect(answer("wastewater", "secondary")).toBe(
      us ? 3000000 / 4000 + " gal/day/ft²" : 12000 / 400 + " m/day"
    );
    expect(answer("water", "contact")).toBe(
      (us ? 60000 / 2880000 : 250 / 12000) * 24 * 60 + " min"
    );
    expect(answer("field", "pump")).toBe(
      us ? 400 / (200 - 120) + " min" : 4000 / (20 - 12) + " s"
    );
  });
});

it("returns to the selected plant and reviews the original missed pins after filtering or retry", () => {
  const back = "/process-lab?country=US&plant=water&state=NY";
  const reviewHref = vi.fn(
    (unit: UnitId, part?: number) => back + "&unit=" + unit + "&part=" + part
  );
  const quiz = LabQuiz({ plant: "water", us: true, back, reviewHref });
  expect(quiz.type).toBe(USGuideQuiz);
  const props = quiz.props as React.ComponentProps<typeof USGuideQuiz>;
  expect(props).toMatchObject({
    currentPath: "/process-lab",
    returnHref: back,
    immediateQuick10: true,
  });
  expect(props.topics?.[12]).toBe(lessonFor("contact")[0]);
  const answers = [13, 2, 6].map(questionId => {
    const q = props.pool[questionId - 1];
    const correct = questionId === 2;
    const module = props.topics![questionId - 1];
    return {
      questionId,
      module,
      correct,
      confidence: null,
      selectedOption: correct ? q.correct : (q.correct + 1) % 4,
      questionObj: {
        id: questionId,
        question: q.prompt,
        module,
        options: q.choices,
        correctIndex: q.correct,
        explanation: q.explanation,
      },
    };
  });
  expect(props.review!([answers[1]])).toBeNull();
  const html = renderToStaticMarkup(props.review!(answers));
  expect(reviewHref.mock.calls).toEqual([
    ["contact", 3],
    ["contact", 2],
  ]);
  expect(html).toContain(parts.contact[3][0]);
  expect(html).toContain('target="_blank"');
  expect(html).toContain('rel="noopener noreferrer"');
});

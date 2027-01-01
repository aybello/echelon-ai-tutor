import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { mockSpecification } from "../../../../server/mockExamSession";
import { ELECTRICIAN_309A } from "@shared/electrician309aBlueprint";

let course: typeof import("./course");
beforeAll(async () => {
  vi.stubGlobal("React", React);
  course = await import("./course");
});

describe("309A course parts", () => {
  it("states the timer, length and section counts that the mock really uses", () => {
    const spec = mockSpecification("electrician-309a");
    expect(spec.count).toBe(ELECTRICIAN_309A.examQuestions);
    expect(spec.duration).toBe(ELECTRICIAN_309A.examDurationMinutes * 60);
    const hours = spec.duration / 3600;
    expect(course.ELECTRICIAN_309A_PASS_FEATURES[0]).toContain(`${spec.count}-question mock exams with a ${hours}-hour timer`);
    expect(course.ELECTRICIAN_309A_SECTIONS.map(section => section.examQuestions)).toEqual([11, 28, 30, 21, 10]);
  });

  it("draws the circuit a question names and nothing for an unknown one", () => {
    const html = (question: Parameters<typeof course.renderElectrician309ADrawing>[0]) =>
      renderToStaticMarkup(React.createElement(React.Fragment, null, course.renderElectrician309ADrawing(question)));
    expect(html({ id: 1, diagramId: "E03" })).toContain('data-circuit-drawing="E03"');
    for (const question of [{ id: 1 }, {}, { id: 1, diagramId: "309A-D03" }, { id: 1, diagramId: null }]) expect(html(question)).toBe("");
  });

  it("states the course limits plainly", () => {
    const text = renderToStaticMarkup(React.createElement(course.Electrician309ALimits)).replace(/\s+/g, " ");
    for (const phrase of ["not affiliated with the Red Seal Program, any apprenticeship authority or CSA", "does not reproduce or drill Canadian Electrical Code rules and tables", "The real exam refers to the code book"]) expect(text).toContain(phrase);
  });
});

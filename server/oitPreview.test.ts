import { describe, expect, it } from "vitest";
import {
  FULL_ACCESS_QUESTION_LIMIT,
  OIT_PREVIEW_CALC_MINIMUMS,
  OIT_PREVIEW_LIMITS,
  buildFullAccessSample,
  buildPreviewSample,
  previewRowsForBank,
  previewLimitForRequest,
  quebecPreviewRows,
} from "./routers/quizRouter";

describe("server-owned OIT preview pools", () => {
  it("keeps Quebec flashcards inside the same fifteen-question practice membership without refilling calculations", () => {
    const rows = Array.from({ length: 60 }, (_, index) => ({
      questionNum: index + 1, module: `Module ${index % 5}`, isCalc: index % 4 === 0 ? "yes" : "no",
    }));
    const practice = quebecPreviewRows(rows);
    const flashcards = quebecPreviewRows(rows, "flashcards");
    expect(practice).toHaveLength(15);
    expect(practice.some(q => q.isCalc === "yes")).toBe(true);
    expect(flashcards).toEqual(practice.filter(q => q.isCalc !== "yes"));
    expect(flashcards.length).toBeLessThan(15);
    expect(flashcards.every(q => practice.some(p => p.questionNum === q.questionNum))).toBe(true);
  });

  it("keeps the promised free limits separate by learning surface", () => {
    expect(OIT_PREVIEW_LIMITS).toEqual({ practice: 15, flashcards: 50, mock: 30 });
    expect(previewLimitForRequest({ bankKey: "oit", previewSurface: "practice" })).toBe(15);
    expect(previewLimitForRequest({ bankKey: "oit", previewSurface: "flashcards" })).toBe(50);
    expect(previewLimitForRequest({ bankKey: "oit", previewSurface: "mock" })).toBe(30);
    expect(previewLimitForRequest({ bankKey: "oit-ww", previewSurface: "flashcards" })).toBe(50);
  });

  it("does not widen previews for paid course banks", () => {
    expect(previewLimitForRequest({ bankKey: "class1-water", previewSurface: "flashcards" })).toBe(15);
  });

  it("guarantees representative calculations in OIT practice and mock previews", () => {
    const rows = Array.from({ length: 60 }, (_, index) => ({
      id: index + 1,
      module: `Module ${(index % 11) + 1}`,
      isCalc: index >= 50 ? "yes" : "no",
    }));

    const practice = buildPreviewSample(
      rows,
      OIT_PREVIEW_LIMITS.practice,
      "practice",
      OIT_PREVIEW_CALC_MINIMUMS.practice,
    );
    const mock = buildPreviewSample(
      rows,
      OIT_PREVIEW_LIMITS.mock,
      "mock",
      OIT_PREVIEW_CALC_MINIMUMS.mock,
    );

    expect(practice).toHaveLength(15);
    expect(practice.filter(row => row.isCalc === "yes")).toHaveLength(2);
    expect(new Set(practice.map(row => row.module)).size).toBeGreaterThanOrEqual(10);
    expect(mock).toHaveLength(30);
    expect(mock.filter(row => row.isCalc === "yes")).toHaveLength(4);
    expect(new Set(mock.map(row => row.module)).size).toBe(11);
  });

  it("keeps all free flashcards conceptual and does not invent missing calculations", () => {
    const rows = Array.from({ length: 60 }, (_, index) => ({
      id: index + 1,
      module: `Module ${(index % 6) + 1}`,
      isCalc: index % 5 === 0 ? "yes" : "no",
    }));
    const flashcards = buildPreviewSample(rows, 50, "flashcards", 0);
    const scarceCalculations = buildPreviewSample(
      rows.filter((_, index) => index < 10),
      10,
      "practice",
      5,
    );

    expect(flashcards.every(row => row.isCalc !== "yes")).toBe(true);
    expect(flashcards).toHaveLength(48);
    expect(scarceCalculations.filter(row => row.isCalc === "yes")).toHaveLength(2);
  });

  it("keeps wastewater modules out of the explicitly labelled Water OIT preview", () => {
    const rows = [
      { module: "Water Treatment", isCalc: "no" },
      { module: "Hydraulics", isCalc: "yes" },
      { module: "Wastewater Treatment", isCalc: "no" },
      { module: "Wastewater Collection Systems", isCalc: "no" },
    ];

    expect(previewRowsForBank(rows, "oit").map(row => row.module)).toEqual([
      "Water Treatment",
      "Hydraulics",
    ]);
    expect(previewRowsForBank(rows, "oit-ww")).toEqual(rows);
  });

  it("excludes only the approved mapped wastewater identities from Water OIT", () => {
    const rows = [1600, 1601, 1611, 1700, 1701].map(questionNum => ({
      questionNum, module: "Secondary & Biological Treatment", isCalc: "no",
    }));
    expect(previewRowsForBank(rows, "oit").map(row => row.questionNum)).toEqual([1600, 1701]);
    expect(previewRowsForBank(rows, "oit-ww")).toBe(rows);
    expect(previewRowsForBank(rows, "class1-water")).toBe(rows);
    expect(rows.map(row => row.questionNum)).toEqual([1600, 1601, 1611, 1700, 1701]);
  });

  it("returns a bounded, module-balanced paid working set", () => {
    const rows = Array.from({ length: 1_050 }, (_, index) => ({
      id: index + 1,
      module: `Module ${(index % 10) + 1}`,
      isCalc: index % 5 === 0 ? "yes" : "no",
    }));

    const sample = buildFullAccessSample(rows, FULL_ACCESS_QUESTION_LIMIT, () => 0.5);

    expect(sample).toHaveLength(200);
    expect(new Set(sample.map(row => row.id)).size).toBe(200);
    expect(new Set(sample.map(row => row.module)).size).toBe(10);
    expect(rows).toHaveLength(1_050);
  });
});

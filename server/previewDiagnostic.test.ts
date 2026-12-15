import { describe, expect, it } from "vitest";
import { buildPreviewDiagnostic } from "../shared/previewDiagnostic";

describe("QuizGate preview diagnostic", () => {
  it.each([0, 3, 5])("localizes French display without changing score or topic identity (%i correct)", correct => {
    const history = Array.from({ length: 5 }, (_, i) => ({ module: "Désinfection", correct: i < correct }));
    const en = buildPreviewDiagnostic(history, 5);
    const fr = buildPreviewDiagnostic(history, 5, "fr");
    expect(fr).toMatchObject({ score: en.score, correct: en.correct, total: en.total, weakTopics: en.weakTopics });
    expect(fr.label).toBe(correct === 5 ? "Très bon début" : correct === 3 ? "Début prometteur" : "Points à renforcer");
    expect(fr.recommendation).not.toBe(en.recommendation);
  });

  it("calculates score, weak topics and a targeted recommendation", () => {
    const result = buildPreviewDiagnostic([
      { module: "Disinfection", correct: false },
      { module: "Disinfection", correct: true },
      { module: "Hydraulics", correct: false },
      { module: "Safety", correct: true },
      { module: "Safety", correct: true },
    ], 5);

    expect(result.score).toBe(60);
    expect(result.correct).toBe(3);
    expect(result.weakTopics).toEqual(["Hydraulics", "Disinfection"]);
    expect(result.recommendation).toContain("Hydraulics");
  });

  it("does not present a readiness or pass prediction", () => {
    const result = buildPreviewDiagnostic(
      Array.from({ length: 15 }, () => ({ module: "Safety", correct: true })),
      15,
    );
    expect(result.label).toBe("Strong start");
    expect(result.recommendation.toLowerCase()).not.toContain("pass");
    expect(result.recommendation.toLowerCase()).not.toContain("ready");
  });
});

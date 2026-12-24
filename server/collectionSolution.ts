// In the original five collection banks the formatter printed each star in
// D**2 as a separate multiplication sign. Correct only that substitution on
// learner reads. Leave stored content, scoring and previously issued mocks alone.
const affectedBanks = new Set(["co", "ia", "mo", "ms", "vt"].map(state => state + "-wastewater-collection"));
const affectedNumbers = new Set([197, 198, 199, 200, 201, 202, 207, 208, 209, 210, 211, 212, 216, 218, 220, 249, 250]);

function displaySquare(text: string) {
  return text.replace(/(0\.785 × (?:\d+(?:\.\d+)?|\(\d+ ÷ 12\))) ×  × 2(?= [×÷=]|\)|$)/g, "$1²");
}

export function collectionSolution(
  bankKey: string,
  questionNum: number,
  explanation: string,
  steps?: { l: string; c: string }[],
) {
  if (!affectedBanks.has(bankKey) || !affectedNumbers.has(questionNum)) return { explanation, steps };
  return {
    explanation: displaySquare(explanation),
    steps: Array.isArray(steps) ? steps.map(step => step?.l === "Substitute stated values" && typeof step.c === "string"
      ? { ...step, c: displaySquare(step.c) }
      : step) : steps,
  };
}

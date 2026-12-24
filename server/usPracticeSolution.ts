// A method-recognition item is not a direction to investigate an active release.
const fittingQuestions = new Set([
  "co-water-treatment:169", "ia-water-treatment:169", "mo-water-treatment:168",
  "ms-water-treatment:168", "vt-water-treatment:168",
]);
const originalFittingExplanation = "Ammonia vapor reacts with chlorine to form a visible white cloud at a leak.";

// In the original five collection banks the formatter printed each star in
// D**2 as a separate multiplication sign. Correct only that substitution on
// learner reads. Leave stored content, scoring and previously issued mocks alone.
const affectedBanks = new Set(["co", "ia", "mo", "ms", "vt"].map(state => state + "-wastewater-collection"));
const affectedNumbers = new Set([197, 198, 199, 200, 201, 202, 207, 208, 209, 210, 211, 212, 216, 218, 220, 249, 250]);

function displaySquare(text: string) {
  return text.replace(/(0\.785 × (?:\d+(?:\.\d+)?|\(\d+ ÷ 12\))) ×  × 2(?= [×÷=]|\)|$)/g, "$1²");
}

export function usPracticeSolution(
  bankKey: string,
  questionNum: number,
  explanation: string,
  steps?: { l: string; c: string }[],
) {
  if (explanation === originalFittingExplanation && fittingQuestions.has(bankKey + ":" + questionNum)) {
    return {
      explanation: explanation + " This describes a controlled check by trained, authorized personnel. If you suspect a release, move to safety, warn others and activate the site emergency plan. Leave investigation to designated responders.",
      steps,
    };
  }
  if (!affectedBanks.has(bankKey) || !affectedNumbers.has(questionNum)) return { explanation, steps };
  return {
    explanation: displaySquare(explanation),
    steps: Array.isArray(steps) ? steps.map(step => step?.l === "Substitute stated values" && typeof step.c === "string"
      ? { ...step, c: displaySquare(step.c) }
      : step) : steps,
  };
}

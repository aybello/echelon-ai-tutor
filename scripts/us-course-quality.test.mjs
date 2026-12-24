import test from "node:test";
import assert from "node:assert/strict";
import {
  auditBank,
  duplicateConcepts,
  exactAnswer,
} from "./us-course-quality.mjs";

const key = "example";
const source = ["Practice handbook", "https://example.org/handbook"];
const common = { bankKey: key, sourceTitle: source[0], sourceUrl: source[1] };
function choices(...options) {
  const [optionA, optionB, optionC, optionD] = options;
  return {
    options,
    optionA,
    optionB,
    optionC,
    optionD,
    correctIndex: 0,
    correctAnswer: optionA,
  };
}
const concept = {
  ...common,
  questionNum: 1,
  isCalc: "no",
  question: "Which measurement indicates depth?",
  ...choices("Feet", "Gallons", "Hours", "Pounds"),
  explanation: "Depth is a distance, measured here in feet.",
};
function calculation(
  answer = "3.83 ft/s",
  expression = "0.408*600/(8*8)",
  display = "0.408 × 600 ÷ (8 × 8)"
) {
  const formula = "Velocity from flow and diameter";
  return {
    ...common,
    questionNum: 2,
    isCalc: "yes",
    question: "What is velocity for 600 gpm through an 8 inch pipe?",
    ...choices(answer, "4.10 ft/s", "3.50 ft/s", "4.30 ft/s"),
    formula,
    unit: "ft/s",
    calculationExpression: expression,
    decimalPlaces: 2,
    explanation: formula + ". Substitute: " + display + " = " + answer + ".",
    steps: JSON.stringify([{ c: formula }, { c: display }, { c: answer }]),
  };
}
function audit(staged, baseline = []) {
  return auditBank({
    key,
    config: {
      count: staged.length,
      calcCount: staged.filter(q => q.isCalc === "yes").length,
      sources: { handbook: source },
    },
    baseline,
    staged,
  });
}
const codes = result => result.blockers.map(b => b.code);

test("exact half-up answers for the three staging regressions, respecting precedence, units and grouping", () => {
  assert.equal(
    exactAnswer("(3.0*(6/24)*22+1.5*(18/24)*12)*8.34/0.80", 1, "lb"),
    "312.8 lb"
  );
  assert.equal(exactAnswer("0.785*(36/12)*(36/12)", 2, "sq ft"), "7.07 sq ft");
  assert.equal(exactAnswer("0.408 * 600 / (8 * 8)", 2, "ft/s"), "3.83 ft/s");
  assert.equal(exactAnswer("(.5 - 3) * 1000 + 3**3", 1, "gal"), "-2,473.0 gal");
  assert.equal(exactAnswer("1 / 3 * 3", 0, "%"), "1 %");
});

test("the calculation language never executes source as code and rejects invalid expressions", () => {
  for (const input of [
    "(4 + 2",
    "1/0",
    "2+3foo",
    "a=7",
    "Math.sqrt(4)",
    "2**99999",
    "2**2**3",
    "2 3",
    "",
  ]) {
    assert.throws(() => exactAnswer(input, 2, "ft"));
  }
});

test("protect the established question independent of row and option order", () => {
  const rearranged = {
    ...concept,
    ...choices("Hours", "Feet", "Gallons", "Pounds"),
    correctIndex: 1,
    correctAnswer: "Feet",
  };
  const report = audit([calculation(), rearranged], [concept]);
  assert.deepEqual(report.blockers, []);
  assert.equal(report.stats.retained, 1);
  assert.deepEqual(codes(audit([calculation()], [concept])), [
    "missing-baseline",
  ]);
  assert.deepEqual(
    codes(audit([{ ...concept, explanation: "Different." }], [concept])),
    ["baseline-drift"]
  );
});

test("duplicate labels, alternate introductions and shuffled repeats do not add learning material", () => {
  const padded = {
    ...concept,
    questionNum: 3,
    question: "Review question: " + concept.question,
    explanation: "A new explanation.",
  };
  const rewritten = {
    ...concept,
    questionNum: 4,
    question: "What unit can express a depth?",
  };
  const numeric = calculation();
  const wrapper = {
    ...numeric,
    questionNum: 5,
    question: "An operator reviews this scenario. " + numeric.question,
  };
  assert.deepEqual(
    duplicateConcepts([concept, padded, rewritten, numeric, wrapper]),
    [
      { questionNum: 3, originalQuestionNum: 1, code: "padded-stem" },
      { questionNum: 4, originalQuestionNum: 1, code: "recycled-concept" },
      { questionNum: 5, originalQuestionNum: 2, code: "padded-stem" },
    ]
  );
  assert.deepEqual(codes(audit([padded, concept])), ["padded-stem"]);
  assert.deepEqual(codes(audit([concept, { ...concept, questionNum: 2 }])), [
    "duplicate-stem",
  ]);
});

test("catch stale answer mirrors, sources and steps, and distinguish old issues from new ones", () => {
  assert.deepEqual(codes(audit([{ ...concept, optionC: "Feet" }])), [
    "answer-key",
  ]);
  assert.deepEqual(
    codes(audit([{ ...concept, sourceUrl: "https://example.org/other" }])),
    ["source"]
  );
  assert.deepEqual(codes(audit([{ ...calculation(), steps: "[]" }])), [
    "worked-solution",
  ]);
  const wrong = calculation("3.82 ft/s");
  assert.deepEqual(codes(audit([wrong])), ["arithmetic"]);
  const legacy = audit([wrong], [wrong]);
  assert.deepEqual(legacy.blockers, []);
  assert.equal(legacy.warnings[0].code, "arithmetic");
});

test("allow displayed exponents, warn on legacy double multiplication and block newly malformed substitutions", () => {
  const expression = "0.408*600/8**2";
  const malformed = calculation(
    "3.83 ft/s",
    expression,
    "0.408 × 600 ÷ 8 ×  × 2"
  );
  assert.deepEqual(codes(audit([malformed])), ["power-format"]);
  assert.equal(
    audit([malformed], [malformed]).warnings[0].code,
    "power-format"
  );
  assert.deepEqual(
    codes(audit([calculation("3.83 ft/s", expression, "0.408 × 600 ÷ 8^2")])),
    []
  );
});

test("different strings cannot conceal numerically equivalent choices", () => {
  const row = {
    ...calculation(),
    ...choices("3.83 ft/s", "3.830 ft/s", "3.50 ft/s", "4.30 ft/s"),
  };
  assert.deepEqual(codes(audit([row])), ["equivalent-options"]);
});

test("a distinct calculation can end with the same question as a definition", () => {
  const definition = {
    ...concept,
    question: "What is the food-to-microorganism ratio?",
  };
  const example = {
    ...calculation(),
    question:
      "BOD loading is 2,500 lb/day and mixed liquor contains 10,000 lb MLVSS. " +
      definition.question,
  };
  assert.deepEqual(duplicateConcepts([definition, example]), []);
  assert.deepEqual(duplicateConcepts([example, definition]), []);
});

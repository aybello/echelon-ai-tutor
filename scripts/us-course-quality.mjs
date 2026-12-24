// Read-only release checks on the actual combined course rows. A clean result
// does not attest to regulatory currency or the correctness of the chosen formula.

const normalize = value =>
  String(value ?? "")
    .normalize("NFKC")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
const optionsKey = row =>
  JSON.stringify(
    (Array.isArray(row.options) ? row.options : []).map(normalize).sort()
  );
const template = text =>
  normalize(text).replace(/(?<![a-z])[-+]?\d[\d,]*(?:\.\d+)?/g, "#");

// Independent of the source builder. Evaluate as fractions, then round the
// exact result once, half away from zero (e.g. 0.408 * 600 / 64 = 3.825).
export function exactAnswer(expression, decimalPlaces, unit) {
  if (
    typeof expression !== "string" ||
    expression.length > 512 ||
    !Number.isInteger(decimalPlaces) ||
    decimalPlaces < 0 ||
    decimalPlaces > 6 ||
    !normalize(unit)
  )
    throw new Error("Invalid calculation fields");
  const tokens = expression.match(/\*\*|\d+(?:\.\d+)?|\.\d+|\S/g) ?? [];
  let index = 0;
  function atom() {
    const token = tokens[index++];
    if (token === "(") {
      const result = sum();
      if (tokens[index++] !== ")")
        throw new Error("Missing closing parenthesis");
      return result;
    }
    if (token === "-") {
      const [n, d] = atom();
      return [-n, d];
    }
    if (!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(token))
      throw new Error("Expected decimal");
    const [whole, fraction = ""] = token.split(".");
    return [BigInt(whole + fraction), 10n ** BigInt(fraction.length)];
  }
  function power() {
    const [n, d] = atom();
    if (tokens[index] !== "**") return [n, d];
    index++;
    const exponent = tokens[index++];
    if (
      !["2", "3"].includes(exponent) ||
      [n, d].some(v => v.toString().length > 1024)
    ) {
      throw new Error("Unsupported power");
    }
    return [n ** BigInt(exponent), d ** BigInt(exponent)];
  }
  function product() {
    let [n, d] = power();
    while (tokens[index] === "*" || tokens[index] === "/") {
      const op = tokens[index++];
      const [a, b] = power();
      if (op === "/" && a === 0n) throw new Error("Division by zero");
      n *= op === "*" ? a : b;
      d *= op === "*" ? b : a;
    }
    return [n, d];
  }
  function sum() {
    let [n, d] = product();
    while (tokens[index] === "+" || tokens[index] === "-") {
      const op = tokens[index++];
      const [a, b] = product();
      n = n * b + (op === "+" ? a : -a) * d;
      d *= b;
    }
    return [n, d];
  }
  const [n, d] = sum();
  if (index !== tokens.length) throw new Error("Unexpected token");
  const scale = 10n ** BigInt(decimalPlaces);
  const abs = x => (x < 0n ? -x : x);
  const rounded = (2n * abs(n) * scale + abs(d)) / (2n * abs(d));
  const sign = n < 0n !== d < 0n && rounded !== 0n ? "-" : "";
  const whole = String(rounded / scale).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const fraction = decimalPlaces
    ? "." + String(rounded % scale).padStart(decimalPlaces, "0")
    : "";
  return sign + whole + fraction + " " + unit;
}

// First occurrence wins, so a release assembler can put protected rows first.
// Compare stems underneath generic introductions, even if choices were shuffled
// or a corrected key was restored. Includes calculations with reused data.
export function duplicateConcepts(rows) {
  const stems = new Map(),
    suffixes = new Map(),
    signatures = new Map(),
    duplicates = [];
  for (const row of rows) {
    const stem = normalize(row.question);
    // Only strip whole introductory sentences / labels, never a numeric qualifier.
    const tails = [...stem.matchAll(/[.:] /g)]
      .filter(m => !/\d/.test(stem.slice(0, m.index)))
      .map(m => stem.slice(m.index + 2))
      .filter(s => s.length >= 20);
    const signature =
      row.isCalc === "no" && normalize(row.explanation)
        ? JSON.stringify([
            optionsKey(row),
            normalize(row.correctAnswer),
            normalize(row.explanation),
          ])
        : null;
    const earlier =
      stems.get(stem) ??
      suffixes.get(stem) ??
      tails.map(s => stems.get(s)).find(Boolean);
    const original = earlier ?? (signature && signatures.get(signature));
    if (original) {
      const code = !earlier
        ? "recycled-concept"
        : normalize(original.question) === stem
          ? "duplicate-stem"
          : "padded-stem";
      duplicates.push({
        questionNum: row.questionNum,
        originalQuestionNum: original.questionNum,
        code,
      });
    }
    if (!stems.has(stem)) stems.set(stem, row);
    for (const tail of tails) if (!suffixes.has(tail)) suffixes.set(tail, row);
    if (signature && !signatures.has(signature)) signatures.set(signature, row);
  }
  return duplicates;
}

function checkCalculation(row, legacy, block, warn) {
  try {
    const expected = exactAnswer(
      row.calculationExpression,
      row.decimalPlaces,
      row.unit
    );
    if (expected !== row.correctAnswer) {
      (legacy &&
        legacy.correctAnswer === row.correctAnswer &&
        legacy.calculationExpression === row.calculationExpression
        ? warn
        : block)("arithmetic", "Expected " + expected);
    }
    const steps = JSON.parse(row.steps);
    const format = expression =>
      expression.replaceAll("*", " × ").replaceAll("/", " ÷ ");
    let substitution = format(row.calculationExpression.replaceAll("**", "^"));
    if (
      row.calculationExpression.includes("**") &&
      steps?.[1]?.c === format(row.calculationExpression)
    ) {
      substitution = steps[1].c;
      (legacy ? warn : block)(
        "power-format",
        "Show powers with ^, not consecutive multiplication signs"
      );
    }
    if (
      !normalize(row.formula) ||
      steps?.length !== 3 ||
      steps[0]?.c !== row.formula ||
      steps[1]?.c !== substitution ||
      steps[2]?.c !== row.correctAnswer ||
      !row.explanation.includes(substitution + " = " + row.correctAnswer) ||
      !row.explanation.includes(row.formula)
    )
      block(
        "worked-solution",
        "Steps or explanation disagree with the calculation"
      );
    const numeric = row.options.map(v => v.slice(0, -row.unit.length - 1));
    if (
      row.options.some(v => !v.endsWith(" " + row.unit)) ||
      numeric.some(v => !/^-?(?:\d{1,3}(?:,\d{3})*|\d+)(?:\.\d+)?$/.test(v))
    ) {
      block("units", "Choices must be numbers in the stated units");
    } else if (
      new Set(numeric.map(v => Number(v.replaceAll(",", "")))).size !== 4
    ) {
      block(
        "equivalent-options",
        "Two displayed choices represent the same amount"
      );
    }
  } catch (error) {
    block("invalid-calculation", error.message);
  }
}

export function auditBank({ key, config, baseline, staged }) {
  const blockers = [],
    warnings = [];
  const previous = new Map(baseline.map(row => [normalize(row.question), row]));
  const seen = new Set(),
    numbers = new Set(),
    templates = new Map();
  const sources = new Set(
    Object.values(config.sources).map(([title, url]) =>
      JSON.stringify([title, url])
    )
  );
  const stats = {
    total: staged.length,
    baseline: baseline.length,
    retained: 0,
    calculations: 0,
    repeatedTemplates: 0,
    largestTemplate: 0,
    repeatedConceptOptions: 0,
    repeatedConceptExplanations: 0,
  };
  const conceptOptions = new Set(),
    conceptExplanations = new Set();
  for (const row of staged) {
    const { questionNum } = row;
    const block = (code, detail) =>
      blockers.push({ code, questionNum, detail });
    const warn = (code, detail) => warnings.push({ code, questionNum, detail });
    if (
      row.bankKey !== key ||
      !Number.isSafeInteger(questionNum) ||
      questionNum < 1 ||
      numbers.has(questionNum)
    ) {
      block("identity", "Invalid bank or duplicate question number");
    }
    numbers.add(questionNum);
    const stem = normalize(row.question),
      legacy = previous.get(stem);
    if (legacy && !seen.has(stem)) stats.retained++;
    seen.add(stem);
    if (
      !stem ||
      !normalize(row.explanation) ||
      !["yes", "no"].includes(row.isCalc)
    ) {
      block("content", "Missing stem, explanation or calculation flag");
    }
    if (
      !Array.isArray(row.options) ||
      row.options.length !== 4 ||
      row.options.some(
        (v, i) =>
          typeof v !== "string" ||
          !normalize(v) ||
          row["option" + "ABCD"[i]] !== v
      ) ||
      new Set(row.options.map(normalize)).size !== 4 ||
      !Number.isInteger(row.correctIndex) ||
      row.correctIndex < 0 ||
      row.correctIndex > 3 ||
      row.options[row.correctIndex] !== row.correctAnswer
    ) {
      block(
        "answer-key",
        "Expected four distinct options and a matching answer, index and A–D fields"
      );
    }
    if (
      legacy &&
      (row.correctAnswer !== legacy.correctAnswer ||
        row.explanation !== legacy.explanation ||
        row.isCalc !== legacy.isCalc ||
        optionsKey(row) !== optionsKey(legacy))
    ) {
      block("baseline-drift", "Established question content changed");
    }
    if (
      !normalize(row.sourceTitle) ||
      !/^https?:\/\/[^\s/]+/.test(row.sourceUrl) ||
      !sources.has(JSON.stringify([row.sourceTitle, row.sourceUrl]))
    ) {
      block("source", "Reference absent from the bank source list");
    }
    if (row.isCalc === "yes") {
      stats.calculations++;
      checkCalculation(row, legacy, block, warn);
      const pattern = template(row.question);
      const count = (templates.get(pattern) ?? 0) + 1;
      templates.set(pattern, count);
      if (count > 1) stats.repeatedTemplates++;
      stats.largestTemplate = Math.max(stats.largestTemplate, count);
    } else {
      const options = optionsKey(row),
        explanation = normalize(row.explanation);
      if (conceptOptions.has(options)) stats.repeatedConceptOptions++;
      if (conceptExplanations.has(explanation))
        stats.repeatedConceptExplanations++;
      conceptOptions.add(options);
      conceptExplanations.add(explanation);
    }
  }
  for (const [stem, row] of previous) {
    if (!seen.has(stem))
      blockers.push({
        code: "missing-baseline",
        questionNum: row.questionNum,
        detail: "Established stem absent",
      });
  }
  for (const { code, questionNum, originalQuestionNum } of duplicateConcepts(
    staged
  )) {
    blockers.push({
      code,
      questionNum,
      detail: "Repeats #" + originalQuestionNum,
    });
  }
  if (
    staged.length !== config.count ||
    stats.calculations !== config.calcCount
  ) {
    blockers.push({
      code: "composition",
      detail:
        "Expected " +
        config.count +
        " items including " +
        config.calcCount +
        " calculations",
    });
  }
  if (stats.repeatedTemplates)
    warnings.push({
      code: "numeric-variants",
      detail:
        stats.repeatedTemplates +
        " additional variants, largest group " +
        stats.largestTemplate,
    });
  if (stats.repeatedConceptOptions || stats.repeatedConceptExplanations) {
    warnings.push({
      code: "concept-overlap",
      detail:
        stats.repeatedConceptOptions +
        " repeated choice sets, " +
        stats.repeatedConceptExplanations +
        " repeated explanations",
    });
  }
  return { key, stats, blockers, warnings };
}

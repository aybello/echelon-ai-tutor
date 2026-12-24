// Offline course assembly. State files select exact source rows rather than
// duplicating the question text or replacing the original grade-indexed IDs.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { join } from "node:path";
import { digest, rawHash, mapRow } from "./lib/pennsylvaniaRelease.mjs";
import { validateBank, normalise } from "./lib/usBank.mjs";
import { analyseOitAnswerCues } from "./lib/oitAnswerCues.mjs";
import { clarifySafety, safetyReferences } from "./lib/usPracticeSafety.mjs";
import { auditBank, exactAnswer } from "./us-course-quality.mjs";

const root = fileURLToPath(new URL("../content/", import.meta.url));
const folder = join(root, "us-practice-extensions");
const index = JSON.parse(readFileSync(join(folder, "index.json"), "utf8"));
export const codes = Object.keys(index.files);
const cache = new Map();
function pinned(file, hash) {
  const bytes = readFileSync(file);
  assert.equal(rawHash(bytes), hash, "Review source drift in " + file);
  return JSON.parse(bytes);
}
function source(key, draft) {
  assert(
    Object.hasOwn(index.banks, key) && /^[a-z0-9-]+$/.test(key),
    "Unknown bank " + key
  );
  const id = key + ":" + draft;
  if (cache.has(id)) return cache.get(id);
  const spec = index.banks[key];
  const dir = join(root, draft ? "us-banks-v2" : "us-banks", key);
  const config = JSON.parse(readFileSync(join(dir, "config.json"), "utf8"));
  const count = draft ? 500 : spec.count;
  assert.equal(config.bankKey, key);
  assert.equal(config.state, spec.state);
  assert.equal(config.count, count);
  const rows = pinned(
    join(dir, "questions", "bank-" + count + ".json"),
    draft ? spec.stagedSha256 : spec.originalSha256
  );
  assert.equal(rows.length, count);
  const sources = Object.values(config.sources);
  for (const [i, row] of rows.entries()) {
    assert.equal(row.bankKey, key);
    assert.equal(row.questionNum, i + 1);
    assert(
      sources.some(
        ([title, url]) => title === row.sourceTitle && url === row.sourceUrl
      ),
      key + " reference mismatch " + (i + 1)
    );
    assert.equal(row.options[row.correctIndex], row.correctAnswer);
  }
  const record = { config, rows };
  cache.set(id, record);
  return record;
}

// Use integer ratios for two half-way values that previously lost a digit
// to floating-point evaluation. Preserve the taught factor in the question.
const corrections = new Map([
  [
    "de-water-treatment:444",
    ["(3.0*(6/24)*22+1.5*(18/24)*12)*834/80", "312.8 lb"],
  ],
  ["la-water-distribution:444", ["408*600/(8*8*1000)", "3.83 ft/s"]],
]);
function correct(sourceRow) {
  const row = structuredClone(sourceRow);
  if (row.isCalc !== "yes") return row;
  const fix = corrections.get(row.bankKey + ":" + row.questionNum);
  if (!fix && !row.calculationExpression.includes("**")) return row;
  const original = row.calculationExpression;
  if (fix) {
    const [expr, answer] = fix;
    for (const op of [expr, original])
      assert.equal(exactAnswer(op, row.decimalPlaces, row.unit), answer);
    row.correctAnswer = answer;
    row.calculationExpression = expr;
    row.question +=
      " Round the final answer to " +
      row.decimalPlaces +
      " decimal " +
      (row.decimalPlaces === 1 ? "place" : "places") +
      ", rounding halves up.";
  }
  const substitution = row.calculationExpression
    .replaceAll("**", "^")
    .replaceAll("*", " × ")
    .replaceAll("/", " ÷ ");
  const steps = JSON.parse(row.steps);
  steps[1].c = substitution;
  steps[2].c = row.correctAnswer;
  row.steps = JSON.stringify(steps);
  const scale = fix
    ? " Express the decimal factors as integer ratios to avoid rounding an intermediate result."
    : "";
  row.explanation =
    row.formula +
    "." +
    scale +
    " Substitute the stated values: " +
    substitution +
    " = " +
    row.correctAnswer +
    ". Round only the final result.";
  return row;
}

const approvedGeneralSources = new Set([
  "https://www.epa.gov/npdes",
  "https://www.epa.gov/sdwa",
  "https://www.wpi-abc.org/",
]);
// A national source alone cannot establish that a question transfers.
// Keep local law, exam administration and reporting obligations in their
// original course. A reviewer still needs to inspect the technical context.
const jurisdiction =
  /\b(?:Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming)\b/i;
const localRule =
  /\b(?:licen[cs]\w+|state rule|operator class|CEUs?|WPI|ABC|state exam|certified operator|regulat\w+|local law|federal|shall|permit|reporting deadline|OSHA|compliance|maximum contaminant level|certification|certificates?)\b/i;
export function transferable(row) {
  const text = [row.question, row.explanation, ...row.options].join(" ");
  return (
    approvedGeneralSources.has(row.sourceUrl) &&
    !/overview|licensing|certif|endorsement|regulations|records|safety|NPDES|level [0-9]/i.test(
      row.module
    ) &&
    !jurisdiction.test(text) &&
    !localRule.test(text)
  );
}
function assemble(key, groups) {
  const { config, rows: baseline } = source(key, false);
  const draft = source(key, true);
  const modules = new Set(baseline.map(r => r.module));
  const references = new Set();
  const combinedSources = { ...config.sources, ...safetyReferences };
  const picks = [];
  let shared = 0;
  for (const [from, override, ids] of groups) {
    const donor = source(from, true);
    assert.equal(donor.config.stream, config.stream, key + " wrong stream");
    for (const [id, ref] of Object.entries(donor.config.sources))
      combinedSources[from + "." + id] = ref;
    for (const num of ids) {
      const original = donor.rows[num - 1];
      const ref = from + ":" + num;
      assert(
        original && original.questionNum === num && !references.has(ref),
        key + " source " + ref
      );
      references.add(ref);
      const row = clarifySafety(correct(original));
      if (from !== key) {
        assert(transferable(row), ref + " requires jurisdiction review");
        shared++;
      }
      if (override) {
        assert.notEqual(from, key);
        row.module = override;
        row.blueprintObjective = override + ": " + row.topic;
      }
      assert(modules.has(row.module), key + " unknown module " + row.module);
      picks.push({ row, ref });
    }
  }
  // Use the destination bank's balanced slot sequence. The first N rows
  // retain every field and are never part of an insert package.
  const provenance = [];
  const added = picks.map(({ row, ref }, i) => {
    const dest = draft.rows[baseline.length + i];
    const options = row.options.filter((_, n) => n !== row.correctIndex);
    options.splice(dest.correctIndex, 0, row.correctAnswer);
    provenance.push(ref);
    const [optionA, optionB, optionC, optionD] = options;
    return {
      ...row,
      bankKey: key,
      questionNum: dest.questionNum,
      itemId: dest.itemId,
      correctIndex: dest.correctIndex,
      options,
      optionA,
      optionB,
      optionC,
      optionD,
    };
  });
  const combined = [...baseline, ...added];
  const rule = {
    ...config,
    sources: combinedSources,
    count: 500,
    calcCount: 150,
  };
  const checks = validateBank(rule, combined, { cues: false });
  const audit = auditBank({ key, config: rule, baseline, staged: combined });
  const errors = [
    ...checks.errors,
    ...audit.blockers.map(b => [b.code, b.questionNum, b.detail].join(" ")),
  ];
  const cues = analyseOitAnswerCues(added);
  if (
    cues.longestRate > 0.35 ||
    cues.shortestRate > 0.35 ||
    cues.longTells.length ||
    cues.shortTells.length ||
    cues.qualifierTells.length
  )
    errors.push("Review answer cues " + JSON.stringify(cues));
  assert.equal(
    new Set(combined.map(r => r.itemId)).size,
    500,
    key + " id collision"
  );
  assert.equal(
    new Set(combined.map(r => normalise(r.question))).size,
    500,
    key + " duplicate prompt"
  );
  assert.deepEqual(errors, [], key + " " + errors.slice(0, 5).join(", "));
  return {
    key,
    baseline,
    added,
    provenance,
    shared,
    warnings: audit.warnings,
    stats: audit.stats,
  };
}

export function buildState(code) {
  assert(codes.includes(code), "Choose one group: " + codes.join(", "));
  const plan = pinned(join(folder, code + ".json"), index.files[code]);
  const keys = Object.keys(index.banks).filter(
    key => index.banks[key].state === code
  );
  assert.deepEqual(
    Object.keys(plan),
    keys,
    "Package must contain exactly the listed banks for " + code
  );
  const courses = keys.map(key => assemble(key, plan[key]));
  const banks = courses.map(({ key, baseline, added, provenance }) => ({
    key,
    live: baseline.length,
    added: added.length,
    total: 500,
    itemIds: provenance,
    rows: added.map(mapRow),
    modules: [...new Set(added.map(row => row.module))],
  }));
  const body = {
    releaseKey: "us-practice-" + code.toLowerCase() + "-20261224",
    total: banks.reduce((n, b) => n + b.added, 0),
    banks,
  };
  const packageSha256 = digest(body);
  assert.equal(
    packageSha256,
    index.packages[code],
    "Review changed output for " + code
  );
  return { courses, pkg: { ...body, packageSha256 } };
}

function main(args) {
  const [which = "all", mode = "check", ...rest] = args;
  assert(
    !rest.length &&
      ["check", "review"].includes(mode) &&
      !(mode === "review" && which === "all"),
    "Use [state|all] [check] or STATE review"
  );
  for (const code of which === "all" ? codes : [which]) {
    const { courses, pkg } = buildState(code);
    if (mode === "review") {
      console.log(
        JSON.stringify(
          {
            status: "candidate-only",
            code,
            packageSha256: pkg.packageSha256,
            courses: courses.map(({ baseline, ...c }) => ({
              ...c,
              existing: baseline.length,
            })),
          },
          null,
          2
        )
      );
    } else {
      console.log(
        JSON.stringify({
          code,
          added: pkg.total,
          packageSha256: pkg.packageSha256,
          banks: courses.map(({ key, shared, added, stats, warnings }) => ({
            key,
            added: added.length,
            shared,
            ...stats,
            warnings,
          })),
        })
      );
    }
  }
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  main(process.argv.slice(2));

// Compare two private, read-only exports. No database connection or writes.
// Report only reviewed bank keys and question numbers, never learner material.
import safety from "../test-safety.cjs";
import { lstatSync, readFileSync, realpathSync } from "node:fs";
import { relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual, parseArgs } from "node:util";
import { correctionBatch } from "../us-launch/plans.mjs";
import { reviewedShape } from "../apply-question-corrections.mjs";
import { loadCorrections as readNotes, planCorrections } from "../apply-notes-corrections.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const review = resolve(root, "content/ny-operator-review-2026-12");
const json = path => JSON.parse(readFileSync(path, "utf8"));
const decode = value => typeof value === "string" ? JSON.parse(value) : value;

function status(values) {
  if (!values.length || values.some(v => v !== "pending" && v !== "corrected" && v !== "mixed")) return "blocked";
  return values.every(v => v === values[0]) ? values[0] : "mixed";
}

function summary(results) {
  const counts = { pending: 0, corrected: 0, stale: 0, missing: 0, duplicate: 0, withheld: 0 };
  for (const item of results) counts[item.status]++;
  return {
    status: status(results.map(r => r.status)), counts,
    issues: results.filter(r => r.status !== "pending" && r.status !== "corrected"),
  };
}

function compareQuestion(matches, edit) {
  if (!matches.length) return "missing";
  if (matches.length > 1) return "duplicate";
  const [row] = matches;
  if (!["approved", "unreviewed"].includes(row.reviewStatus)) return "withheld";
  const steps = Object.hasOwn(edit.expected, "steps");
  const validIndex = Number.isInteger(row.correctIndex) ||
    (typeof row.correctIndex === "string" && /^[0-3]$/.test(row.correctIndex));
  if (!validIndex || (steps && row.steps === undefined)) return "stale";
  try {
    const actual = reviewedShape(row, steps);
    // Match the planner's exact comparison of each field, including nested steps.
    const same = target => Object.keys(target).every(k => JSON.stringify(actual[k]) === JSON.stringify(target[k]));
    if (same(edit.expected)) return "pending";
    if (same({ ...edit.expected, ...edit.set })) return "corrected";
  } catch {
    // A malformed field may contain private text. Never echo the parse error.
  }
  return "stale";
}

/** Pass the array returned by the reviewed correction file loader. */
export function compareQuestions(rows, corrections) {
  if (!Array.isArray(rows) || !corrections.length) throw new Error("Missing question inputs");
  return summary(corrections.map(edit => {
    const { bankKey, questionNum } = edit;
    const matches = rows.filter(row => row?.bankKey === bankKey &&
      (row.questionNum === questionNum || row.questionNum === String(questionNum)));
    return { bankKey, questionNum, status: compareQuestion(matches, edit) };
  }));
}

// Recover the original document from the exact replacements present. Comparing
// the full document catches unrelated edits a text-only replacement can miss.
function classifyNotes(row, bankKey, edits) {
  const original = json(resolve(root, "content/us-banks", bankKey, "overviews.json"));
  const make = subset => planCorrections(new Map([[bankKey, original]]), subset).get(bankKey) ?? original;
  const corrected = make(edits);
  try {
    const document = decode(row.overviewsJson);
    if (isDeepStrictEqual(original, document)) return edits.map(() => "pending");
    if (isDeepStrictEqual(corrected, document)) return edits.map(() => "corrected");
    const applied = edits.filter(edit => JSON.stringify(document[edit.module]).includes(JSON.stringify(edit.new)));
    if (isDeepStrictEqual(make(applied), document)) {
      return edits.map(edit => applied.includes(edit) ? "corrected" : "pending");
    }
  } catch {
    // Missing modules, malformed JSON and unexpected shapes are stale.
  }
  return edits.map(() => "stale");
}

export function compareNotes(rows) {
  if (!Array.isArray(rows)) throw new Error("Missing note inputs");
  const corrections = readNotes(resolve(review, "notes.json"));
  const groups = [...new Set(corrections.map(edit => edit.bankKey))];
  return summary(groups.flatMap(bankKey => {
    const edits = corrections.filter(edit => edit.bankKey === bankKey);
    const matches = rows.filter(row => row?.bankKey === bankKey);
    const states = matches.length === 1 ? classifyNotes(matches[0], bankKey, edits)
      : edits.map(() => matches.length ? "duplicate" : "missing");
    return states.map((value, i) => ({ bankKey, change: i + 1, status: value }));
  }));
}

function readExport(file) {
  const source = lstatSync(file);
  const rel = relative(realpathSync(root), realpathSync(file));
  if (!source.isFile() || !(rel === ".." || rel.startsWith(".." + sep)) || source.size > 32 * 1024 * 1024) {
    throw new Error("Use private files outside the checkout");
  }
  return json(file);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  safety.assertPreloaded();
  try {
    const { values } = parseArgs({ options: {
      questions: { type: "string" }, notes: { type: "string" }, "additional-plan": { type: "string" },
    } });
    const rows = readExport(values.questions);
    const additional = values["additional-plan"];
    const referencePlan = resolve(root, "content/us-reference-review-2026-12/corrections.json");
    if (additional !== undefined && resolve(additional) !== referencePlan) throw new Error("Unsupported additional plan");
    const extra = additional ? correctionBatch("us-reference", "original") : [];
    const questions = compareQuestions(rows, correctionBatch("ny-operator", "original"));
    const notes = compareNotes(readExport(values.notes));
    const ny = { status: status([questions.status, notes.status]), questions, notes };
    const reference = additional ? compareQuestions(rows, extra) : undefined;
    console.log(JSON.stringify({ mode: "offline", ny, reference }, null, 2));
    if ([ny, reference].some(packageState => ["mixed", "blocked"].includes(packageState?.status))) process.exitCode = 1;
  } catch {
    console.error("Comparison blocked. Check private JSON files and reviewed plans. Usage: review-state.mjs --questions FILE --notes FILE [--additional-plan FILE]");
    process.exitCode = 2;
  }
}

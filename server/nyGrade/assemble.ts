// Offline assembly only. An index refers to a precise Echelon source row.
// Neither an index nor an upstream review marker can release a practice bank.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { nyExamProfile } from "../../shared/nyExamPrep";
import { nyGradePaths, type NYSelection } from "../../shared/nyGradePractice";
import { reviseNYConcept } from "./conceptRevisions";
import { calculate } from "./arithmetic";
import { usOverview, usSpelling } from "./usSpelling";
import { digest, normalized, type GradeBank, type GradeItem, type Overview } from "./contract";
import { projectNYWaterNotes, projectNYWaterQuestions, type NYWaterKey } from "./waterCorrections";

type Source = Omit<GradeItem, "id" | "isCalc" | "steps"> & {
  bankKey: string; questionNum: number; reviewStatus: string; isCalc: string;
  calculationExpression?: string; expression?: string; steps?: string;
  correctAnswer: string; optionA: string; optionB: string; optionC: string; optionD: string;
};
type ChoiceEdit = {
  source: string; index: number; choice: string;
  question?: string; explanation?: string;
};

/** Scope these editorial changes to the private NY grade package only. Hash the
 * learner-facing source before changing a distractor, never the key or its slot. */
export function refineNYWastewater(item: GradeItem, key: string, edit: ChoiceEdit): GradeItem {
  const { question, options, correctIndex, explanation } = item;
  if (item.isCalc || digest(JSON.stringify([question, options, correctIndex, explanation])) !== edit.source ||
      !Number.isInteger(edit.index) || edit.index < 0 || edit.index >= options.length || edit.index === correctIndex ||
      !edit.choice.trim() || edit.choice !== edit.choice.trim() || edit.choice === options[edit.index] ||
      (edit.question != null && !edit.question.trim()) || (edit.explanation != null && !edit.explanation.trim())) {
    throw new Error("Invalid or stale NY display edit at " + key);
  }
  const revised = [...options];
  revised[edit.index] = edit.choice;
  if (new Set(revised.map(s => s.trim().toLowerCase())).size !== 4)
    throw new Error("Duplicate NY display choice at " + key);
  return { ...item, question: edit.question ?? question, options: revised, explanation: edit.explanation ?? explanation };
}

type Reference = { bankKey: string; questionNum: number };
function read<T>(path: string): T {
  return JSON.parse(readFileSync(join("content", path), "utf8"));
}
// Three ABC questions stay excluded below. Selected ABC calculations can
// receive feedback corrections only when their complete source still matches.
type Feedback = Reference & {
  expected: Pick<Source, "question" | "options" | "correctIndex" | "explanation"> & { steps: GradeItem["steps"] | null };
  set: { explanation: string; steps?: GradeItem["steps"] };
};
function projectFeedback(q: Source, edit: Feedback, key: string): Source {
  const { expected, set } = edit;
  if (q.isCalc !== "yes" || !set.steps || !set.explanation || Object.keys(set).some(k => k !== "steps" && k !== "explanation")
    || q.question !== expected.question || q.correctIndex !== expected.correctIndex || q.explanation !== expected.explanation
    || JSON.stringify(q.options) !== JSON.stringify(expected.options)
    || JSON.stringify(JSON.parse(q.steps ?? "null")) !== JSON.stringify(expected.steps))
    throw new Error("Unexpected NY reference correction at " + key);
  return { ...q, explanation: set.explanation, steps: JSON.stringify(set.steps) };
}
function exclusions() {
  const held = new Set(["us:abc-water-treatment:139", "us:abc-water-distribution:183", "us:abc-water-distribution:208"]);
  for (const q of read<{ withheld: Reference[] }>("exam-bank-expansion/release-exclusions.json").withheld)
    held.add("exp:" + q.bankKey + ":" + q.questionNum);
  for (const q of read<Reference[]>("question-review-2026-12/corrections.json")) {
    for (const prefix of ["exp", "gap"]) {
      held.add(prefix + ":" + q.bankKey.replace("-wastewater-coll", "-water-coll") + ":" + q.questionNum);
    }
  }
  return held;
}

const directories = { us: "us-banks", exp: "exam-bank-expansion", gap: "exam-bank-gap-1000" };
function rows(pkg: keyof typeof directories, folder: string) {
  const dir = join(directories[pkg], folder);
  let file = "additions.json";
  if (pkg === "us") {
    const bank = readdirSync(join("content", dir, "questions")).filter(f => /^bank-\d+\.json$/.test(f));
    if (bank.length !== 1) throw new Error("Ambiguous source bank " + folder);
    file = join("questions", bank[0]);
  }
  const raw = read<Source[]>(join(dir, file));
  const source = folder === "ny-water-treatment" || folder === "ny-water-distribution"
    ? projectNYWaterQuestions(folder, raw) : raw;
  const map = new Map(source.map(q => [q.questionNum, q]));
  if (map.size !== source.length) throw new Error("Duplicate source numbers in " + folder);
  return map;
}

function verifyMath(q: Source, key: string) {
  const expr = q.calculationExpression ?? q.expression;
  const value = /^\$?(-?\d+)(?:\.(\d+))?(?=\D|$)/.exec(q.correctAnswer.trim().replaceAll(",", ""));
  if (!expr || !value || calculate(expr, value[2]?.length ?? 0) !== BigInt(value[1] + (value[2] ?? "")))
    throw new Error("Calculation differs from keyed answer at " + key);
  const steps = JSON.parse(q.steps ?? "[]") as GradeItem["steps"];
  if (!Array.isArray(steps) || !steps.length || steps.some(s => !s.c?.trim() || !s.l?.trim()))
    throw new Error("Invalid working at " + key);
  return steps;
}

export function nyAssembler() {
  const sources = new Map<string, ReturnType<typeof rows>>();
  const held = exclusions();
  const choices = new Map(Object.entries(read<Record<string, ChoiceEdit>>("ny-grade-practice/wastewater-distractors.json")));
  const plan = read<Feedback[]>("us-reference-review-2026-12/corrections.json");
  const edits = new Map(plan.map(edit => ["us:" + edit.bankKey + ":" + edit.questionNum, edit]));
  if (edits.size !== plan.length) throw new Error("Duplicate ABC reference correction");
  return function assemble(path: NYSelection): GradeBank {
    if (!nyGradePaths.some(p => p.id === path.id && p.family === path.family && p.grade === path.grade && p.stream === path.stream))
      throw new Error("NY selection unavailable");
    const prefix = "ny-grade-practice/" + path.family;
    const ids = read<Record<string, string[]>>(prefix + ".json")[path.grade];
    const topics = read<Record<string, number | string>>(prefix + ".topics.json");
    const profile = nyExamProfile(path.stream, path.grade);
    const water = !profile ? ("ny-" + path.stream) as NYWaterKey : undefined;
    const notes: GradeBank["notes"] = {};
    if (water) {
      const original = read<Record<string, Overview>>("us-banks/" + water + "/overviews.json");
      for (const [module, note] of Object.entries(projectNYWaterNotes(water, original))) {
        notes[module] = usOverview(note);
      }
    }
    if (!Array.isArray(ids) || ids.length !== 1000 || new Set(ids).size !== 1000) throw new Error("NY needs 1,000 distinct source rows in " + path.id);
    const seen = new Set<string>();
    const questions = ids.map((key, i): GradeItem => {
      const match = /^(us|exp|gap):([a-z0-9-]+):([1-9]\d*)$/.exec(key);
      if (!match || held.has(key)) throw new Error("Invalid or withheld NY source " + key);
      const [, pkg, folder, num] = match;
      const src = pkg + ":" + folder;
      if (!sources.has(src)) sources.set(src, rows(pkg as keyof typeof directories, folder));
      const source = sources.get(src)!.get(Number(num));
      const edit = edits.get(key);
      const q = source && edit ? projectFeedback(source, edit, key) : source;
      const category = topics[key];
      const module = profile ? typeof category === "number" && profile.topics[category]?.area
        : typeof category === "string" && category.trim();
      if (!q || !module || !["unreviewed", "reviewed", "approved"].includes(q.reviewStatus)
        || !["easy", "medium", "hard"].includes(q.difficulty) || !["yes", "no"].includes(q.isCalc)
        || !q.question.trim() || !q.explanation.trim() || !q.topic.trim()
        || q.options.length !== 4 || new Set(q.options.map(s => s.trim().toLowerCase())).size !== 4
        || q.options.some(s => !s.trim()) || q.options[q.correctIndex] !== q.correctAnswer
        || !Number.isInteger(q.correctIndex) || JSON.stringify(q.options) !== JSON.stringify([q.optionA, q.optionB, q.optionC, q.optionD]))
        throw new Error("Inconsistent NY question or topic " + key);
      // Validate the source above before making any display edits. Two options
      // or questions differing only by spelling must still stay distinct.
      const question = usSpelling(q.question);
      const options = q.options.map(usSpelling);
      if (new Set(options.map(o => o.trim().toLowerCase())).size !== 4 ||
        options[q.correctIndex] !== usSpelling(q.correctAnswer))
        throw new Error("Ambiguous NY choices after US spelling edits at " + key);
      const isCalc = q.isCalc === "yes";
      const steps = isCalc ? verifyMath(q, key).map(({ l, c }) => ({
        l: usSpelling(l), c: usSpelling(c),
      })) : [];
      const sourceItem = { id: i + 1, module, topic: module, question, difficulty: q.difficulty,
        isCalc, options, correctIndex: q.correctIndex, explanation: usSpelling(q.explanation), steps };
      const choice = profile && choices.get(key);
      const item = reviseNYConcept(key, choice ? refineNYWastewater(sourceItem, key, choice) : sourceItem);
      const stem = normalized(item.question);
      if (!stem || seen.has(stem)) throw new Error("Duplicate NY prompt pattern in " + path.id + " at " + key);
      seen.add(stem);
      return item;
    });
    if (profile && profile.topics.some(t => !questions.some(q => q.module === t.area)))
      throw new Error("Missing practice area for " + path.id);
    return { id: path.id, questions, notes };
  };
}

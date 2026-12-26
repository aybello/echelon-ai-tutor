import { createHash } from "node:crypto";
import type { CourseSuiteMetadata, SuitePrompt, validateCourseSuiteSources } from "../../shared/courseSuite";
import treatmentPractice500 from "./treatmentPractice500";
import treatmentExtra from "./treatmentPracticeExtra";
import collectionPractice500 from "./collectionPractice500";
import collectionExtra from "./collectionPracticeExtra";
import { treatmentProcess } from "./treatmentProcess";
import { treatmentOperations } from "./treatmentOperations";
import { collectionSystems } from "./collectionSystems";
import { collectionField } from "./collectionField";
import { localCollection } from "./localCollection";
import { localTreatment } from "./localTreatment";
import { regionalCollection } from "./regionalCollection";
import type { Item, Module } from "./module";

// This insert-only practice expansion leaves every original mock and option
// position intact. Preserve the approved sales gate, proofs and saved receipts.
export const VERSION = "ww-2026-12-v3";
export const PRACTICE_CONTENT_REVISION = "ww-2026-12-v5";
const optionOrderSeed = VERSION;
type Pool = "practice" | "mock";
type Row = ReturnType<typeof makeRow>;
const normalize = (s: string) => s.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();

export function makeRow(item: Item, area: string, topic: string, pool: Pool, id: string) {
  const [stem, correct, other1, other2, other3, explanation, difficulty, calculation] = item;
  // Reproducible across hosts and attempts within this release. No answer is
  // inferred from row number. Changing answer order requires a version bump.
  const positions = [correct, other1, other2, other3].map((label, index) => ({
    label, index, order: createHash("sha256").update(JSON.stringify([optionOrderSeed, id, label])).digest("hex"),
  })).sort((a, b) => a.order < b.order ? -1 : a.order > b.order ? 1 : 0);
  return {
    id, area, topic, stem, pool, difficulty, explanation, calculation,
    options: positions.map(p => p.label), key: positions.findIndex(p => p.index === 0),
    steps: calculation ? [calculation + " ≈ " + correct] : [],
  };
}

export function prompt(q: Row) {
  return { id: q.id, area: q.area, topic: q.topic, stem: q.stem, options: [...q.options] };
}

export function validateWastewaterGrades(source: Parameters<typeof validateCourseSuiteSources>[1]) {
  const stems = new Set<string>();
  for (const pool of ["practice", "mock"] as const) {
    for (const item of source[pool]) {
      const q = item as SuitePrompt & Partial<Row>;
      const stem = normalize(q.stem);
      if (q.pool !== pool || !Number.isInteger(q.key) || q.key! < 0 || q.key! >= 4 ||
        !Array.isArray(q.steps) || q.steps.some(s => typeof s !== "string" || !s.trim()) ||
        typeof q.explanation !== "string" || q.explanation.trim().length < 25 ||
        !["e", "m", "h"].includes(q.difficulty ?? "") || new Set(q.options.map(normalize)).size !== 4 ||
        stems.has(stem)) throw new Error("Invalid wastewater assessment row " + q.id);
      stems.add(stem);
    }
  }
}

function buildBank(code: string, stream: "treatment" | "collection", local: Module, core: Module[]) {
  const key = "us-ww-" + code.toLowerCase() + "-" + stream;
  // Use compact section labels in the study workspace. Semantic chapter
  // names remain part of the stable item and card IDs.
  const modules = [local, ...core];
  if (new Set(modules.map(m => m.lesson.area)).size !== modules.length)
    throw new Error("Duplicate chapter for " + key);
  if (local.lesson.area !== "local" || modules.length !== 11) throw new Error("Missing chapters for " + key);
  for (const mod of modules) {
    if ((mod === local ? mod.practice.length !== 6 : ![49, 50].includes(mod.practice.length)) || mod.mock.length !== (mod === local ? 4 : 10) ||
      mod.cards.length !== (mod === local ? 6 : 8) || !mod.sources.length ||
      mod.sources.some(s => !s.title.trim() || new URL(s.url).protocol !== "https:")) {
      throw new Error("Incomplete wastewater module " + key + " " + mod.lesson.area);
    }
  }
  const questions = (pool: Pool) => modules.flatMap((m, i) => m[pool].map((item, n) =>
    makeRow(item, String(i + 1), m.lesson.title, pool, [key, m.lesson.area, pool, n + 1].join("."))));
  const practice = questions("practice"), mock = questions("mock");
  const cards = modules.flatMap((m, i) => m.cards.map(([front, back], n) => ({
    id: key + "." + m.lesson.area + ".card." + (n + 1), area: String(i + 1), front, back,
  })));
  const metadata: CourseSuiteMetadata = {
    key, version: VERSION, authority: "wastewaterCourse",
    sources: { practice: key + ".practice", mock: key + ".reserved", lessons: key + ".lessons", cards: key + ".cards" },
    exam: { questions: 100, poolSize: mock.length, durationMinutes: 180, passPercent: 70, pool: "reserved" },
  };
  return {
    metadata, practice, mock, cards, lessons: modules.map((m, i) => ({ ...m.lesson, area: String(i + 1) })),
    references: modules.map((m, i) => ({ area: String(i + 1), sources: m.sources })),
  };
}

// Appending to each chapter preserves the IDs of the original practice and
// reserved questions. Local requirements are specific to the edition.
function extendPractice(core: Module[], extra: Record<string, Item[]>, next: Record<string, Item[]>): Module[] {
  if (Object.keys(next).length !== core.length) throw new Error("Unexpected practice expansion");
  if (Object.keys(extra).length !== core.length) throw new Error("Unexpected wastewater supplement");
  return core.map(mod => {
    const added = extra[mod.lesson.area];
    if (mod.practice.length !== 15 || !added || ![9, 10].includes(added.length))
      throw new Error("Incomplete practice supplement for " + mod.lesson.area);
    const suffix = next[mod.lesson.area];
    if (!suffix || suffix.length !== 25) throw new Error("Incomplete practice expansion for " + mod.lesson.area);
    return { ...mod, practice: [...mod.practice, ...added, ...suffix] };
  });
}

export const curricula = {
  treatment: { local: localTreatment, core: extendPractice([...treatmentProcess, ...treatmentOperations], treatmentExtra, treatmentPractice500) },
  collection: { local: { ...localCollection, ...regionalCollection }, core: extendPractice([...collectionSystems, ...collectionField], collectionExtra, collectionPractice500) },
};
if (Object.keys(localCollection).some(k => Object.hasOwn(regionalCollection, k))) throw new Error("Conflicting collection paths");
export type WastewaterBank = ReturnType<typeof buildBank>;
export const banks: Readonly<Record<string, WastewaterBank>> = Object.fromEntries(
  (["treatment", "collection"] as const).flatMap(stream => {
    const { local, core } = curricula[stream];
    return Object.entries(local).map(([code, module]) => {
      const bank = buildBank(code, stream, module, core);
      return [bank.metadata.key, bank] as const;
    });
  }),
);

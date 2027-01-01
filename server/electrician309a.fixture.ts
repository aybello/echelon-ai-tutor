/**
 * SYNTHETIC TEST DATA. Not course content and never shown to a learner.
 *
 * The text is machine-made filler. It has the exact shape and task totals of the
 * private 309A package and about the same amount of text per question, so tests can
 * exercise the release script, mock, practice preview and flashcards without it.
 */
import { createHash } from "node:crypto";
import {
  ELECTRICIAN_309A_MOCK_NUMBERS, ELECTRICIAN_309A_MODULES, ELECTRICIAN_309A_PRACTICE_NUMBERS, ELECTRICIAN_309A_TASKS, electrician309aModuleLabel,
} from "../shared/electrician309aBlueprint";

/** Small seeded generator, so every run sees the same fixture and the same draws. */
export function seededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const SYLLABLES = ["ba", "con", "dre", "fil", "gor", "hel", "jun", "kir", "lam", "mot", "nes", "pol", "quer", "rus", "sten", "tov", "ul", "ves", "wim", "zan"];
export function filler(random: () => number, length: number, syllables = 1) {
  let text = "Synthetic";
  while (true) {
    const word = Array.from({ length: syllables + Math.floor(random() * 2) }, () => SYLLABLES[Math.floor(random() * SYLLABLES.length)]).join("");
    if (text.length + word.length + 2 > length) return text;
    text += ` ${word}`;
  }
}

/** A complete file in the shape of the private mock-300.json. */
export function syntheticMockPool() {
  const random = seededRandom(309);
  let num = ELECTRICIAN_309A_MOCK_NUMBERS.first;
  return {
    version: "synthetic-fixture",
    questions: ELECTRICIAN_309A_TASKS.flatMap(task => Array.from({ length: task.examQuestions * 3 }, (_, index) => {
      const isCalc = index % 4 === 0;
      return {
        num: num++,
        task: task.code, subtask: `${task.code}.01`, module: task.module, topic: `Synthetic topic ${task.code}`,
        difficulty: (["easy", "medium", "hard"] as const)[index % 3],
        question: `${filler(random, 200)}?`,
        options: [0, 1, 2, 3].map(option => `${filler(random, 70)} ${option}`),
        correctIndex: index % 4,
        explanation: `PRIVATE explanation. ${filler(random, 190)}.`,
        steps: isCalc ? [1, 2, 3].map(step => ({ l: `Step ${step}`, c: filler(random, 60) })) : [],
        isCalc,
        diagramId: index % 10 === 1 ? "E05" : null,
      };
    })),
  };
}

/** 500 rows as the shared `questions` table would return them. */
export function syntheticPracticeRows() {
  const modules = [...new Set(ELECTRICIAN_309A_TASKS.map(task => task.module))];
  const { first, last } = ELECTRICIAN_309A_PRACTICE_NUMBERS;
  return Array.from({ length: last - first + 1 }, (_, index) => ({
    id: 70_000 + index, bankKey: "electrician-309a", questionNum: first + index, module: modules[index % modules.length],
    difficulty: "medium", question: `Synthetic practice question ${first + index}?`,
    options: JSON.stringify(["Option a", "Option b", "Option c", "Option d"]), correctIndex: index % 4,
    explanation: `PRACTICE explanation ${first + index}`, steps: null, tip: null, isCalc: index % 7 === 3 ? "yes" : "no",
    topic: `Synthetic topic ${index % 28}`, cognitiveLevel: "application", reviewStatus: "approved",
  }));
}

/** A complete file in the shape of the private cards-168.json: six cards for each task. */
export function syntheticCards() {
  const random = seededRandom(168);
  return ELECTRICIAN_309A_TASKS.flatMap(task => Array.from({ length: 6 }, () => task)).map((task, index) => ({
    id: `309A-F-${String(index + 1).padStart(3, "0")}`, module: task.module, task: task.code,
    front: `${filler(random, 90, 3)} ${index + 1}?`, back: `PRIVATE ${filler(random, 120, 3)} ${index + 1}.`,
  }));
}

/** A complete file in the shape of the private practice-500.json. */
export function syntheticPracticeFile() {
  const random = seededRandom(1001);
  const tasks = ELECTRICIAN_309A_TASKS.flatMap(task => Array.from({ length: task.examQuestions * 5 }, () => task));
  // Visitors see the 15 lowest numbers, which must hold three questions from each section.
  const preview = [..."ABCDE"].flatMap(code => tasks.filter(task => task.code.startsWith(code)).slice(0, 3));
  const rest = [...tasks];
  for (const task of preview) rest.splice(rest.indexOf(task), 1);
  return [...preview, ...rest].map((task, index) => {
    const isCalc = index % 5 === 0;
    return {
      itemId: `SYNTHETIC-${index + 1}`, bankKey: "electrician-309a", questionNum: ELECTRICIAN_309A_PRACTICE_NUMBERS.first + index,
      module: task.module, difficulty: (["easy", "medium", "hard"] as const)[index % 3],
      question: `${filler(random, 190)} ${index}?`, options: [0, 1, 2, 3].map(option => `${filler(random, 70)} ${option}`),
      correctIndex: index % 4, explanation: `${filler(random, 190)}.`,
      steps: isCalc ? JSON.stringify([1, 2, 3].map(step => ({ l: `Step ${step}`, c: filler(random, 60) }))) : null,
      tip: null, isCalc: isCalc ? "yes" : "no", topic: `Synthetic topic ${task.code}`, cognitiveLevel: index % 2 ? "recall" : "application",
      sourceTitle: "Synthetic source", sourceReference: `Task ${task.code}`, sourceUrl: "https://example.test/synthetic",
      blueprintObjective: `${task.code}.01`, diagramId: index % 10 === 1 ? "E05" : null,
    };
  });
}

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
const FIRST = { mock: ELECTRICIAN_309A_MOCK_NUMBERS.first, cards: 1 } as const;

/** The rows the release script stores for one private set. */
export const syntheticStoredRows = (set: keyof typeof FIRST) =>
  (set === "mock" ? syntheticMockPool().questions : syntheticCards()).map((item, index) => {
    const payload = JSON.stringify(item);
    return { questionNum: FIRST[set] + index, contentHash: sha256(payload), payload };
  });

/** The three private files and the answer-free record that belongs to them. */
export function syntheticPackage() {
  const files = {
    "practice-500.json": JSON.stringify(syntheticPracticeFile()),
    "mock-300.json": JSON.stringify(syntheticMockPool()),
    "cards-168.json": JSON.stringify(syntheticCards()),
  };
  const rowsSha256 = (set: keyof typeof FIRST) => sha256(syntheticStoredRows(set).map(row => `${row.questionNum}:${row.contentHash}`).join("\n"));
  const body = {
    releaseKey: "electrician-309a-20270101", reviewAttribution: "owner-authorized-ai-reviewed:2027-01-01",
    moduleTargets: Object.fromEntries(ELECTRICIAN_309A_MODULES.map(module => [electrician309aModuleLabel(module), module.examQuestions])),
    practice: { file: "practice-500.json", count: 500, sha256: sha256(files["practice-500.json"]) },
    mock: { file: "mock-300.json", count: 300, version: "synthetic-fixture", sha256: sha256(files["mock-300.json"]), rowsSha256: rowsSha256("mock") },
    cards: { file: "cards-168.json", count: 168, sha256: sha256(files["cards-168.json"]), rowsSha256: rowsSha256("cards") },
  };
  return { files, record: { ...body, packageSha256: sha256(JSON.stringify(body)) } };
}

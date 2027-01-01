/**
 * SYNTHETIC TEST DATA. Not course content and never shown to a learner.
 *
 * Machine-made filler in the exact shape and topic totals of the private Texas
 * Journeyman Electrician package, so tests can run the release script, both mock
 * parts, the preview and the flashcards without it.
 */
import { createHash } from "node:crypto";
import {
  TEXAS_ELECTRICIAN_AREAS, TEXAS_ELECTRICIAN_MOCK_FORMS, TEXAS_ELECTRICIAN_MOCK_NUMBERS, TEXAS_ELECTRICIAN_MODULE_TARGETS,
  TEXAS_ELECTRICIAN_PART_KEYS, TEXAS_ELECTRICIAN_PRACTICE_NUMBERS, texasElectricianOnScreen,
} from "../shared/texasElectricianBlueprint";
import { filler, seededRandom } from "./electrician309a.fixture";

const BANK = "tx-journeyman-electrician";
const LEVELS = ["easy", "medium", "hard"] as const;
/** The first two knowledge questions on branch circuits stand for a pair that one exam must not show together. */
const pairOf = (questions: { num: number; part: string; module: string }[]) => {
  const branch = TEXAS_ELECTRICIAN_AREAS.find(area => area.code === "branch")!.name;
  const [one, other] = questions.filter(row => row.part === "knowledge" && row.module === branch);
  return [[one.num, other.num]] as [number, number][];
};

/** A complete file in the shape of the private mock-255.json. */
export function syntheticTexasMockPool() {
  const random = seededRandom(2026);
  let num = TEXAS_ELECTRICIAN_MOCK_NUMBERS.first;
  const questions = TEXAS_ELECTRICIAN_PART_KEYS.flatMap(part => TEXAS_ELECTRICIAN_AREAS.flatMap(area =>
    Array.from({ length: texasElectricianOnScreen(area, part) * TEXAS_ELECTRICIAN_MOCK_FORMS }, (_, index) => ({
      num: num++, part, module: area.name, topic: `Synthetic topic ${area.code}`, difficulty: LEVELS[index % 3],
      question: `${filler(random, 200)}?`, options: [0, 1, 2, 3].map(option => `${filler(random, 60)} ${option}`), correctIndex: num % 4,
      explanation: `PRIVATE explanation. ${filler(random, 200)}.`,
      steps: part === "calculations" ? [1, 2, 3].map(step => ({ l: `Step ${step}`, c: `PRIVATE ${filler(random, 60)}` })) : null,
    }))));
  return { version: "synthetic-fixture", neverTogether: pairOf(questions), questions };
}

/** 500 rows as the shared `questions` table would return them. */
export function syntheticTexasPracticeRows() {
  const { first, last } = TEXAS_ELECTRICIAN_PRACTICE_NUMBERS;
  return Array.from({ length: last - first + 1 }, (_, index) => ({
    id: 80_000 + index, bankKey: BANK, questionNum: first + index, module: TEXAS_ELECTRICIAN_AREAS[index % 10].name,
    difficulty: "medium", question: `Synthetic practice question ${first + index}?`,
    options: JSON.stringify(["Option a", "Option b", "Option c", "Option d"]), correctIndex: index % 4,
    explanation: `PRACTICE explanation ${first + index}`, steps: null, tip: null, isCalc: index % 15 > 10 ? "yes" : "no",
    topic: `Synthetic topic ${index % 28}`, cognitiveLevel: "application", reviewStatus: "approved",
  }));
}

/** A complete file in the shape of the private cards-180.json: 18 cards for each topic. */
export function syntheticTexasCards() {
  const random = seededRandom(180);
  return TEXAS_ELECTRICIAN_AREAS.flatMap(area => Array.from({ length: 18 }, () => area)).map((area, index) => ({
    id: `TXE-F-${String(index + 1).padStart(3, "0")}`, module: area.name, section: `${200 + index}.1`,
    front: `${filler(random, 90, 3)} ${index + 1}?`, back: `PRIVATE ${filler(random, 120, 3)} ${index + 1}.`,
  }));
}

/** A complete file in the shape of the private practice-500.json. */
export function syntheticTexasPracticeFile() {
  const random = seededRandom(1001);
  return Array.from({ length: 500 }, (_, index) => {
    const isCalc = index % 3 === 0;
    return {
      itemId: `SYNTHETIC-${index + 1}`, bankKey: BANK, questionNum: TEXAS_ELECTRICIAN_PRACTICE_NUMBERS.first + index,
      module: TEXAS_ELECTRICIAN_AREAS[index % 10].name, difficulty: LEVELS[index % 3],
      question: `${filler(random, 190)} ${index}?`, options: [0, 1, 2, 3].map(option => `${filler(random, 60)} ${option}`),
      correctIndex: index % 4, explanation: `${filler(random, 190)}.`,
      steps: isCalc ? JSON.stringify([1, 2, 3].map(step => ({ l: `Step ${step}`, c: filler(random, 60) }))) : null,
      tip: null, isCalc: isCalc ? "yes" : "no", topic: "Synthetic topic", cognitiveLevel: index % 2 ? "recall" : "application",
      sourceTitle: "Synthetic source", sourceReference: "Synthetic outline", sourceUrl: "https://example.test/synthetic",
      blueprintObjective: "Synthetic objective",
    };
  });
}

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
const FIRST = { mock: TEXAS_ELECTRICIAN_MOCK_NUMBERS.first, cards: 1 } as const;

/** The rows the release script stores for one private set. */
export const syntheticTexasStoredRows = (set: keyof typeof FIRST) =>
  (set === "mock" ? syntheticTexasMockPool().questions : syntheticTexasCards()).map((item, index) => {
    const payload = JSON.stringify(item);
    return { questionNum: FIRST[set] + index, contentHash: sha256(payload), payload };
  });

/** The three private files and the answer-free record that belongs to them. */
export function syntheticTexasPackage() {
  const mock = syntheticTexasMockPool();
  const files = {
    "practice-500.json": JSON.stringify(syntheticTexasPracticeFile()),
    "mock-255.json": JSON.stringify(mock),
    "cards-180.json": JSON.stringify(syntheticTexasCards()),
  };
  const rowsSha256 = (set: keyof typeof FIRST) => sha256(syntheticTexasStoredRows(set).map(row => `${row.questionNum}:${row.contentHash}`).join("\n"));
  const body = {
    releaseKey: "tx-journeyman-electrician-20270101", reviewAttribution: "owner-authorized-ai-reviewed:2027-01-01",
    moduleTargets: TEXAS_ELECTRICIAN_MODULE_TARGETS,
    practice: { file: "practice-500.json", count: 500, sha256: sha256(files["practice-500.json"]) },
    mock: { file: "mock-255.json", count: 255, version: mock.version, neverTogether: mock.neverTogether, sha256: sha256(files["mock-255.json"]), rowsSha256: rowsSha256("mock") },
    cards: { file: "cards-180.json", count: 180, sha256: sha256(files["cards-180.json"]), rowsSha256: rowsSha256("cards") },
  };
  return { files, record: { ...body, packageSha256: sha256(JSON.stringify(body)) } };
}

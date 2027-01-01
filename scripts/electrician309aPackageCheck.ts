/**
 * Checks that need the private 309A questions, answers and cards. The repository is
 * public, so CI cannot run them. `node scripts/electrician-309a-release.mjs` runs them
 * whenever the package is present and stops if the package is missing. Nothing is skipped.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { ENV } from "../server/_core/env";
import { parseElectrician309aCards } from "../server/electrician309aCards";
import { drawElectrician309aMock, parseElectrician309aMockPool } from "../server/electrician309aMockPool";
import { issueMockSession, mockOwner, mockSpecification } from "../server/mockExamSession";
import { ELECTRICIAN_309A_TASKS, ELECTRICIAN_309A_TASK_COUNTS } from "../shared/electrician309aBlueprint";
import { electrician309aDrawingFor } from "../shared/electrician309aDrawings";
import { committableFiles, findQuotedPrivateText as findQuoted309aText } from "./lib/privateCourseText";

export { findQuoted309aText };

type PracticeRow = {
  questionNum: number; question: string; options: string[]; correctIndex: number; explanation: string;
  steps: string | null; blueprintObjective: string; diagramId: string | null;
};
type MockRow = Omit<PracticeRow, "questionNum" | "blueprintObjective" | "steps"> & { num: number; subtask: string; steps: unknown };

const DRAWS = 300;
const CARDS_PER_TASK = 6;
const COURSE = "electrician-309a";
const fail = (message: string): never => { throw new Error(message); };
const stem = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Every message names question numbers only, never their text. */
export function checkElectrician309aPackage(
  files: { practice: unknown; mock: unknown; cards: unknown },
  drawingFor: (questionNum: number) => string | undefined = electrician309aDrawingFor,
) {
  const pool = parseElectrician309aMockPool(files.mock);
  const cards = parseElectrician309aCards(files.cards);
  const practice = files.practice as PracticeRow[];
  const mock = (files.mock as { questions: MockRow[] }).questions;
  const all = [...practice.map(row => ({ ...row, num: row.questionNum, subtask: row.blueprintObjective })), ...mock];

  for (const row of all) if (drawingFor(row.num) !== (row.diagramId ?? undefined)) fail(`question ${row.num} and the drawing map disagree`);
  for (const task of ELECTRICIAN_309A_TASKS) {
    const found = practice.filter(row => row.blueprintObjective.startsWith(`${task.code}.`)).length;
    if (found !== task.examQuestions * 5) fail(`task ${task.code} has ${found} practice questions, expected ${task.examQuestions * 5}`);
  }

  const practiceStems = new Set(practice.map(row => stem(row.question)));
  const shared = mock.filter(row => practiceStems.has(stem(row.question)));
  if (shared.length) fail(`mock questions also in practice: ${shared.map(row => row.num).join(", ")}`);

  const rightAnswerLongest = all.filter(row => row.options.every((option, index) =>
    index === row.correctIndex || option.length < row.options[row.correctIndex].length)).length / all.length;
  if (rightAnswerLongest >= 0.25) fail(`the right answer is the longest option in ${Math.round(rightAnswerLongest * 100)}% of questions`);
  for (const index of [0, 1, 2, 3]) {
    const share = all.filter(row => row.correctIndex === index).length / all.length;
    if (share <= 0.2 || share >= 0.3) fail(`answer position ${index + 1} holds ${Math.round(share * 100)}% of the right answers`);
  }

  const code = /\bCEC\b|\bC22\.1\b|\b(rule|section|table|appendix)\s+\d|(?<![\d-])\b\d{1,2}-\d{3,4}\b/i;
  const quoted = [
    ...all.map(row => ({ name: row.num, text: [row.question, ...row.options, row.explanation].join(" ") })),
    ...cards.map(card => ({ name: card.id, text: `${card.front} ${card.back}` })),
  ].filter(item => code.test(item.text));
  if (quoted.length) fail(`a Code rule or table number is quoted in ${quoted.map(item => item.name).join(", ")}`);

  const cardTasks = ELECTRICIAN_309A_TASKS.flatMap(task => Array<string>(CARDS_PER_TASK).fill(task.code));
  if (cards.length !== cardTasks.length || cards.some((card, index) => card.task !== cardTasks[index])) fail("there must be six cards for each task, in task order");
  for (const card of cards) if (card.front.length > 140 || card.back.length > 220) fail(`card ${card.id} is too long`);
  // Two cards this alike could both look right in the matching game.
  for (const side of ["front", "back"] as const) {
    const words = cards.map(card => new Set(card[side].toLowerCase().match(/[a-z0-9]{4,}/g) ?? []));
    words.forEach((one, i) => words.slice(0, i).forEach((other, j) => {
      const common = [...one].filter(word => other.has(word)).length;
      if (common >= 3 && common / Math.min(one.size, other.size) > 0.6) fail(`cards ${cards[j].id} and ${cards[i].id} have nearly the same ${side}`);
    }));
  }

  // issueMockSession throws if the signed session, with every question and solution, is too large.
  const cookieSecret = ENV.cookieSecret;
  ENV.cookieSecret = "309a-package-check-only";
  let largestSession = 0;
  try {
    const owner = mockOwner({ userId: null, studentEmail: "package-check@example.test" });
    for (let draw = 0; draw < DRAWS; draw++) {
      const form = drawElectrician309aMock(pool.questions);
      const counts: Record<string, number> = {};
      for (const question of form) counts[question.task] = (counts[question.task] ?? 0) + 1;
      if (new Set(form.map(question => question.id)).size !== form.length
        || ELECTRICIAN_309A_TASKS.some(task => counts[task.code] !== ELECTRICIAN_309A_TASK_COUNTS[task.code])) fail("a mock draw has the wrong mix");
      const { token } = issueMockSession({
        ...mockSpecification(COURSE), owner, preview: false, questionNums: form.map(question => question.id),
        issuedQuestions: form.map(({ id, task: _task, steps, ...question }) => ({ ...question, questionNum: id, steps: steps ?? null, tip: null })),
      });
      largestSession = Math.max(largestSession, token.length);
    }
  } finally {
    ENV.cookieSecret = cookieSecret;
  }
  return { practice: practice.length, mock: mock.length, cards: cards.length, mockDraws: DRAWS, largestSession };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const file = (name: string) => JSON.parse(readFileSync(resolve(process.argv[2], name), "utf8")) as unknown;
    const files = { practice: file("practice-500.json"), mock: file("mock-300.json"), cards: file("cards-168.json") };
    const result = checkElectrician309aPackage(files);
    const quoted = findQuoted309aText(files, committableFiles(resolve(import.meta.dirname, "..")));
    if (quoted.length) fail(`private text is quoted in files that git would commit: ${quoted.join("; ")}`);
    console.log(JSON.stringify(result));
  } catch (error) {
    console.error(`309A package check failed: ${error instanceof Error ? error.message : "unknown error"}`);
    process.exitCode = 1;
  }
}

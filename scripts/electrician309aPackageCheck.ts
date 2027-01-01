/**
 * Checks that need the private 309A questions, answers and cards. The repository is
 * public, so CI cannot run them. `node scripts/electrician-309a-release.mjs` runs them
 * whenever the package is present and stops if the package is missing. Nothing is skipped.
 */
import { execFileSync } from "node:child_process";
import { lstatSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { ENV } from "../server/_core/env";
import { parseElectrician309aCards } from "../server/electrician309aCards";
import { drawElectrician309aMock, parseElectrician309aMockPool } from "../server/electrician309aMockPool";
import { issueMockSession, mockOwner, mockSpecification } from "../server/mockExamSession";
import { ELECTRICIAN_309A_TASKS, ELECTRICIAN_309A_TASK_COUNTS } from "../shared/electrician309aBlueprint";
import { electrician309aDrawingFor } from "../shared/electrician309aDrawings";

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

/**
 * Names every file that quotes the start of a question, an explanation or a card side.
 * Six words are enough, or four with a number in them. Shorter openings are everyday
 * phrases that other courses share. Option text is left out for the same reason.
 */
export function findQuoted309aText(files: { practice: unknown; mock: unknown; cards: unknown }, sources: Iterable<{ file: string; text: string }>) {
  const rows = [...files.practice as PracticeRow[], ...(files.mock as { questions: MockRow[] }).questions];
  const openings = new Map<string, string | number>();
  const add = (name: string | number, item: string) => {
    for (const { index } of item.matchAll(/\W|$/g)) {
      const opening = item.slice(0, index);
      const words = opening.split(/\s+/).length;
      if (words >= 6 || (words >= 4 && /\d/.test(opening))) openings.set(opening, name);
    }
  };
  for (const row of rows) for (const item of [row.question, row.explanation]) add("num" in row ? row.num : row.questionNum, item);
  for (const card of files.cards as { id: string; front: string; back: string }[]) for (const item of [card.front, card.back]) add(card.id, item);
  const longest = Math.max(...[...openings.keys()].map(opening => opening.length));
  const found = new Map<string, Set<string | number>>();
  for (const { file, text } of sources) {
    for (const { index, 0: mark } of text.matchAll(/["'`]/g)) {
      const end = text.indexOf(mark, index + 1);
      if (end < 0 || end - index > longest + 1) continue;
      const name = openings.get(text.slice(index + 1, end));
      if (name !== undefined) found.set(file, (found.get(file) ?? new Set()).add(name));
    }
  }
  return [...found].map(([file, names]) => `${file} (${[...names].join(", ")})`);
}

/** Every text file that `git add -A` would put in the public repository. */
function* committableFiles(root: string) {
  const list = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "-z"], { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  for (const file of new Set(list.split("\0").filter(Boolean))) {
    const path = resolve(root, file);
    if (!lstatSync(path, { throwIfNoEntry: false })?.isFile()) continue;
    const bytes = readFileSync(path);
    if (!bytes.includes(0)) yield { file, text: bytes.toString("utf8") };
  }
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

/**
 * Checks that need the private Texas Journeyman Electrician questions, answers and cards.
 * The repository is public, so CI cannot run them. `node scripts/tx-journeyman-electrician-release.mjs`
 * runs them whenever the package is present and stops if the package is missing. Nothing is skipped.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { ENV } from "../server/_core/env";
import { issueMockSession, mockOwner, mockSpecification } from "../server/mockExamSession";
import { drawTexasElectricianMock, parseTexasElectricianCards, parseTexasElectricianMockPool } from "../server/texasElectrician";
import {
  TEXAS_ELECTRICIAN, TEXAS_ELECTRICIAN_AREAS, TEXAS_ELECTRICIAN_PART_KEYS, TEXAS_ELECTRICIAN_PARTS, texasElectricianTargets,
} from "../shared/texasElectricianBlueprint";
import { committableFiles, findQuotedPrivateText } from "./lib/privateCourseText";

type PracticeRow = {
  questionNum: number; module: string; question: string; options: string[]; correctIndex: number; explanation: string; steps: string | null;
};
type MockRow = Omit<PracticeRow, "questionNum" | "steps"> & { num: number; steps: unknown };

const DRAWS = 300;
const LABEL = "Texas electrician";
const fail = (message: string): never => { throw new Error(message); };
const stem = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Every message names question numbers only, never their text. */
export function checkTexasElectricianPackage(files: { practice: unknown; mock: unknown; cards: unknown }) {
  const pool = parseTexasElectricianMockPool(files.mock);
  const cards = parseTexasElectricianCards(files.cards);
  const practice = files.practice as PracticeRow[];
  const mock = (files.mock as { questions: MockRow[] }).questions;
  const all = [...practice.map(row => ({ ...row, num: row.questionNum })), ...mock];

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

  // The course was not compared with the code book, and no official body has reviewed it. Nothing may suggest otherwise.
  const claims = /\bNFPA\b|\bofficial(?:ly)?\b|TDLR[- ]approved|PSI[- ]approved|actual exam question|guarantee/i;
  const claiming = [
    ...all.map(row => ({ name: row.num, text: [row.question, ...row.options, row.explanation].join(" ") })),
    ...cards.map(card => ({ name: card.id, text: `${card.front} ${card.back}` })),
  ].filter(item => claims.test(item.text));
  if (claiming.length) fail(`wording that claims approval or an official source in ${claiming.map(item => item.name).join(", ")}`);

  for (const area of TEXAS_ELECTRICIAN_AREAS) {
    if (!practice.some(row => row.module === area.name)) fail(`no practice questions for ${area.code}`);
    if (!cards.some(card => card.module === area.name)) fail(`no cards for ${area.code}`);
  }
  for (const card of cards) if (card.front.length > 140 || card.back.length > 220) fail(`card ${card.id} is too long`);
  // Two cards this alike could both look right in the matching game.
  for (const side of ["front", "back"] as const) {
    const words = cards.map(card => new Set(card[side].toLowerCase().match(/[a-z0-9]{4,}/g) ?? []));
    words.forEach((one, i) => words.slice(0, i).forEach((other, j) => {
      const common = [...one].filter(word => other.has(word)).length;
      if (common >= 4 && common / Math.min(one.size, other.size) > 0.75) fail(`cards ${cards[j].id} and ${cards[i].id} have nearly the same ${side}`);
    }));
  }

  // issueMockSession throws if the signed session, with every question and solution, is too large.
  const cookieSecret = ENV.cookieSecret;
  ENV.cookieSecret = "tx-electrician-package-check-only";
  let largestSession = 0;
  try {
    const owner = mockOwner({ userId: null, studentEmail: "package-check@example.test" });
    for (const part of TEXAS_ELECTRICIAN_PART_KEYS) {
      const { grade, scored: scoredCount, questions: total } = TEXAS_ELECTRICIAN_PARTS[part];
      const targets = texasElectricianTargets(part);
      for (let draw = 0; draw < DRAWS; draw++) {
        const { scored, unscored } = drawTexasElectricianMock(pool, part);
        const form = [...scored, ...unscored];
        const counts: Record<string, number> = {};
        for (const question of form) counts[question.module] = (counts[question.module] ?? 0) + 1;
        if (scored.length !== scoredCount || new Set(form.map(question => question.id)).size !== total
          || Object.entries(targets).some(([name, wanted]) => counts[name] !== wanted)) fail("a mock draw has the wrong mix");
        const { token } = issueMockSession({
          ...mockSpecification(TEXAS_ELECTRICIAN.courseKey, undefined, undefined, grade), owner, preview: false,
          questionNums: form.map(question => question.id), unscoredQuestionNums: unscored.map(question => question.id),
          issuedQuestions: form.map(({ id, part: _part, steps, ...question }) => ({ ...question, questionNum: id, steps: steps ?? null, tip: null })),
        });
        largestSession = Math.max(largestSession, token.length);
      }
    }
  } finally {
    ENV.cookieSecret = cookieSecret;
  }
  return { practice: practice.length, mock: mock.length, cards: cards.length, mockDraws: DRAWS * TEXAS_ELECTRICIAN_PART_KEYS.length, largestSession };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const file = (name: string) => JSON.parse(readFileSync(resolve(process.argv[2], name), "utf8")) as unknown;
    const files = { practice: file("practice-500.json"), mock: file("mock-255.json"), cards: file("cards-180.json") };
    const result = checkTexasElectricianPackage(files);
    const quoted = findQuotedPrivateText(files, committableFiles(resolve(import.meta.dirname, "..")));
    if (quoted.length) fail(`private text is quoted in files that git would commit: ${quoted.join("; ")}`);
    console.log(JSON.stringify(result));
  } catch (error) {
    console.error(`${LABEL} package check failed: ${error instanceof Error ? error.message : "unknown error"}`);
    process.exitCode = 1;
  }
}

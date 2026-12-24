import { answerIndex, texasAnswers } from "../shared/texasPractice";
import type { ReserveRow } from "./stateMockReserve";

// The four statements are displayed separately. The other response labels
// allow the existing signed review, tutor and handoff to address every subset.
export function multi(id: number, module: string, difficulty: ReserveRow["difficulty"], question: string,
  choices: [string, string, string, string], answers: number[], explanation: string): ReserveRow {
  if (![2, 3].includes(answers.length) || new Set(answers).size !== answers.length
      || answers.some(i => !Number.isInteger(i) || i < 0 || i > 3)) throw new Error("Invalid Texas response key " + id);
  const mask = answers.reduce((n, i) => n | (1 << i), 0);
  return { id, module, topic: module, difficulty, question: "Select all that apply. " + question,
    options: texasAnswers(choices), correctIndex: answerIndex(mask), explanation, isCalc: false };
}

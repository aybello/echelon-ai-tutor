import { texasReserved } from "../shared/texasPractice";
import { technicianReserve } from "../shared/municipalMock";
import { ELECTRICIAN_309A_MOCK_NUMBERS } from "../shared/electrician309aBlueprint";
import { TEXAS_ELECTRICIAN, TEXAS_ELECTRICIAN_MOCK_NUMBERS } from "../shared/texasElectricianBlueprint";
import type { IssuedMockQuestion } from "./mockExamSession";

// These numbers exist in signed mock review, never in the regular quiz bank.
export const isDelawareStatement = (id: number) => id >= 82001 && id <= 82999;
export const isTechnicianSupplement = technicianReserve;

export function isStateMockReserve(course: string, id: number) {
  return texasReserved(course, id)
    || (course === "de-wastewater-treatment" && isDelawareStatement(id))
    || ((course === "ok-water-distribution" || course === "ok-wastewater-collection") && isTechnicianSupplement(id))
    || (course === "mi-wastewater-treatment" && id >= 60001 && id <= 60999)
    || (course === "il-wastewater-treatment" && id >= 85001 && id <= 88999)
    || (course === "in-wastewater-treatment" && id >= 61001 && id <= 61999)
    || ((course === "ca-wastewater-treatment" || course === "ca-wastewater-treatment-i") && id >= 70001 && id <= 79999)
    || (course === "ut-water-treatment" && id >= 81001 && id <= 81999)
    || (course === "nm-water-treatment" && id >= 80001 && id <= 80999)
    || (course === "nc-water-treatment" && id >= 50001 && id <= 59999)
    || (course === "electrician-309a" && id >= ELECTRICIAN_309A_MOCK_NUMBERS.first && id <= ELECTRICIAN_309A_MOCK_NUMBERS.last)
    || (course === TEXAS_ELECTRICIAN.courseKey && id >= TEXAS_ELECTRICIAN_MOCK_NUMBERS.first && id <= TEXAS_ELECTRICIAN_MOCK_NUMBERS.last);
}

export type ReserveRow = {
  id: number;
  module: string;
  topic: string;
  difficulty: "easy" | "medium" | "hard";
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  isCalc: boolean;
  steps?: { l: string; c: string }[];
};

/** Server-only practice content. The stable ID covers the entire item and key.
 * Retire changed items and use a fresh ID. Never reuse an old item's number. */
export function item(
  id: number, topic: string, difficulty: ReserveRow["difficulty"],
  question: string, options: [string, string, string, string], correctIndex: 0 | 1 | 2 | 3,
  explanation: string, ...work: [string, string][]
): ReserveRow {
  return {
    id, module: topic, topic, difficulty, question, options, correctIndex, explanation,
    isCalc: work.length > 0,
    ...(work.length && { steps: work.map(([l, c]) => ({ l, c })) }),
  };
}

type Identity = Pick<IssuedMockQuestion, "questionNum" | "question" | "module" | "options" | "correctIndex">;

export function reserve(rows: ReserveRow[]) {
  const byId = new Map(rows.map(row => [row.id, row]));
  if (byId.size !== rows.length) throw new Error("Duplicate reserve question number");
  return {
    questions: () => structuredClone(rows),
    isCurrent: (issued: Identity) => {
      const row = byId.get(issued.questionNum);
      return !!row && row.question === issued.question && row.module === issued.module
        && row.correctIndex === issued.correctIndex && issued.options.length === row.options.length
        && issued.options.every((option, index) => option === row.options[index]);
    },
  };
}

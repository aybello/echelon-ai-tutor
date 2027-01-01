// Content metadata only. No registration, storefront, question or exam-delivery code.
import { syllabus } from "./topics";
export type Paper = keyof typeof syllabus;
type Level = 1 | 2 | 3 | 4 | 5;
export const practiceMix = {
  version: "2027-01-01.1",
  notice:
    "This mix is Echelon's practice choice. The exam body doesn't publish one.",
} as const;

export const papersByClass = {
  4: ["4A", "4B"],
  3: ["3A-1", "3A-2", "3B-1", "3B-2"],
  5: ["5th"],
  2: ["2A1", "2A2", "2A3", "2B1", "2B2", "2B3"],
  1: ["1A1", "1A2", "1A3", "1A4", "1B1", "1B2", "1B3", "1B4"],
} as const satisfies Record<Level, readonly Paper[]>;
const written = new Set<Paper>(["1A1", "1A2", "1A3", "1A4", "1B1", "1B2"]);

export function paperFormat(paper: Paper) {
  const level = Number(paper.charAt(0)) as Level;
  if (written.has(paper))
    return {
      kind: "written",
      level,
      minutes: 210,
      presented: 7,
      attempt: 5,
      marksEach: 20,
      allowCompulsory: true,
      passPercent: 65,
      practiceTarget: 19,
      reservedTarget: 21,
    } as const;
  return {
    kind: "multiple-choice",
    level,
    minutes: 180,
    presented: 100,
    passPercent: 65,
    practiceTarget: level === 4 ? 500 : level === 3 || level === 5 ? 400 : 300,
    reservedTarget: level === 4 ? 300 : 200,
    practiceChoices: 4,
    durationSource:
      paper === "1B3"
        ? "Saskatchewan lists three hours. Confirm the time with the regulator."
        : undefined,
    note:
      paper === "5th"
        ? "Reference lists differ on the number of choices. Check with the regulator."
        : undefined,
  } as const;
}

// First Class multiple-choice topics vary widely in breadth. Weight them by
// the square root of the objective count to leave space for narrow topics.
// Use largest remainders, breaking equal shares in syllabus order.
export function practicePlan(paper: Paper) {
  const { practiceTarget } = paperFormat(paper);
  const rows: ReadonlyArray<readonly [string, string, number]> =
    syllabus[paper];
  const weights = rows.map(([, , weight]) =>
    paper === "1B3" || paper === "1B4" ? Math.sqrt(weight) : weight
  );
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const count = weights.map(weight =>
    Math.floor((weight * practiceTarget) / total)
  );
  const remainder = weights.map((weight, i) => ({
    i,
    part: (weight * practiceTarget) % total,
  }));
  const leftover = practiceTarget - count.reduce((sum, n) => sum + n, 0);
  for (const { i } of remainder
    .sort((a, b) => b.part - a.part || a.i - b.i)
    .slice(0, leftover))
    count[i]++;
  return rows.map(([code, title], i) => ({
    code,
    title,
    planned: count[i],
    section: paper === "4A" ? String.fromCharCode(65 + i) : code,
  }));
}

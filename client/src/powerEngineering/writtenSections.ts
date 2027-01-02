import { paperFormat, papersByClass } from "./papers";
import { syllabus } from "./topics";
import {
  type selfMarkWrittenAttempt,
  WRITTEN_RULES as rules,
} from "./writtenAttempt";

type SectionRow = {
  code: string;
  title: string;
  points: number;
  maximum: number;
  attempts: number;
};

type Breakdown = {
  rows: SectionRow[];
  missing: number;
  revisit?: SectionRow;
};

// Optional feedback for an already scored submission. Never guess a topic from
// a prompt ID or attribute the two optional omissions to a syllabus section.
export function writtenSections(
  score: ReturnType<typeof selfMarkWrittenAttempt> | null | undefined,
  guides?: readonly { id: string; section?: string }[]
): Breakdown | undefined {
  if (!score || guides?.length !== score.attempted.length) return;
  const missing = rules.limit - score.attempted.length;
  if (!guides.length) return { rows: [], missing };

  const byId = new Map(guides.map(g => [g.id, g.section]));
  const totals = new Map<string, { count: number; hundredths: number }>();
  for (const { id, points } of score.attempted) {
    const code = byId.get(id);
    if (!code || !byId.delete(id)) return;
    const total = totals.get(code) ?? { count: 0, hundredths: 0 };
    total.count++;
    total.hundredths += Math.round(points * 100);
    totals.set(code, total);
  }

  // A single written paper must account for every section. The host checks
  // the paper against its trusted scope before returning guide metadata.
  const matches = papersByClass[1].filter(
    paper =>
      paperFormat(paper).kind === "written" &&
      [...totals.keys()].every(code =>
        syllabus[paper].some(([key]) => key === code)
      )
  );
  if (matches.length !== 1) return;

  const result: Breakdown = { rows: [], missing };
  let lowest = { count: 1, hundredths: rules.marksPerProblem * 100 };
  for (const [code, title] of syllabus[matches[0]]) {
    const total = totals.get(code);
    if (!total) continue;
    const row = {
      code,
      title,
      points: total.hundredths / 100,
      maximum: rules.marksPerProblem * total.count,
      attempts: total.count,
    };
    result.rows.push(row);
    // Compare exact fractions. Ties keep syllabus order. A perfect score
    // never generates a suggestion, even if time ran out before five starts.
    if (total.hundredths * lowest.count < lowest.hundredths * total.count) {
      result.revisit = row;
      lowest = total;
    }
  }
  return result;
}

import { z } from "zod";
import { revisionTopics } from "@shared/revisionPlan";

// A signed course stores local study signals only after a verified answer.
// Do not retain the selected choice, solution, receipt, question or tutor text.
const timestamp = z.number().int().positive().max(8640000000000000);
export const browserMark = z.object({ firstAt: timestamp, firstRight: z.boolean(), lastMissAt: timestamp.nullable() });
export type BrowserMark = z.infer<typeof browserMark>;
export function recordAnswer(previous: BrowserMark | undefined, right: boolean, now: number): BrowserMark {
  return {
    firstAt: previous?.firstAt ?? now,
    firstRight: previous?.firstRight ?? right,
    lastMissAt: right ? previous?.lastMissAt ?? null : now,
  };
}

export type StudySignal<Id> = { id: Id; topic: string; seen: boolean; mark?: BrowserMark };
export function browserTopics<Id>(items: StudySignal<Id>[], now: number) {
  // Earlier versions knew only the most recent grade. It cannot supply a
  // first attempt and must never be offered as a new question.
  return revisionTopics(items.filter(item => !item.seen || item.mark).map(({ topic, mark }) => ({
    topic, concept: "topic", firstAt: mark?.firstAt ?? null, firstRight: mark?.firstRight ?? false,
    lastMissAt: mark?.lastMissAt ?? null, unresolvedMockMiss: false,
  })), now).map(row => ({
    ...row, fresh: row.due ? items.find(item => item.topic === row.topic && !item.seen && !item.mark)?.id : undefined,
  }));
}

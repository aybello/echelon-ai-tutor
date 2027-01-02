import type { SuitePrompt } from "../../shared/courseSuite";
import {
  paperFormat,
  practiceMix,
  type Paper,
} from "../../client/src/powerEngineering/papers";
import {
  areaFor,
  checkPaperId,
} from "../../client/src/powerEngineering/practiceTopics";
import { syllabus } from "../../client/src/powerEngineering/topics";

type FormPlan = {
  paper: string;
  version: string;
  durationMinutes: number;
  passPercent: number;
  itemsPerForm: number;
  forms: readonly { form: number; questionIds: readonly string[] }[];
};

// Server-side only. Bind the independently verified plan to the same immutable,
// versioned reserve order used for grading and resuming a signed attempt.
export function reserveSelector(
  paper: Paper,
  pool: readonly Pick<SuitePrompt, "id" | "area" | "topic">[],
  plan: FormPlan
) {
  const format = paperFormat(paper);
  if (
    !Object.hasOwn(syllabus, paper) ||
    format.kind !== "multiple-choice" ||
    plan.paper !== paper ||
    plan.version !== practiceMix.version ||
    plan.durationMinutes !== format.minutes ||
    plan.passPercent !== format.passPercent ||
    plan.itemsPerForm !== format.presented ||
    pool.length !== format.reservedTarget ||
    plan.forms.length * format.presented !== pool.length
  )
    throw new Error("Mismatched reserved form plan");

  const topics = new Set<string>(syllabus[paper].map(([code]) => code));
  const formById = new Map<string, number>();
  for (const [i, { form, questionIds }] of plan.forms.entries()) {
    if (form !== i + 1 || questionIds.length !== format.presented)
      throw new Error("Invalid reserved form");
    for (const id of questionIds) {
      if (formById.has(id)) throw new Error("Repeated form member");
      formById.set(id, form);
    }
  }
  const seen = plan.forms.map(() => new Set<string>());
  const membership: number[] = [];
  for (const { id, area, topic } of pool) {
    checkPaperId(paper, id, "M");
    const form = formById.get(id);
    if (!form || !topic || !topics.has(topic) || areaFor(paper, topic) !== area)
      throw new Error("Unmatched reserved item");
    formById.delete(id);
    seen[form - 1].add(topic);
    membership.push(form);
  }
  if (formById.size || seen.some(keys => keys.size !== topics.size))
    throw new Error("Incomplete reserved form coverage");

  // The shared engine shuffles the whole pool. Equal-sized, disjoint forms
  // give every form an equal chance. Keep the shuffled order within it.
  return (order: readonly number[]) => {
    if (
      order.length !== membership.length ||
      new Set(order).size !== membership.length
    )
      throw new Error("Invalid reserved order");
    const selected: number[] = [];
    for (const index of order) {
      if (!Number.isInteger(index) || index < 0 || index >= membership.length)
        throw new Error("Invalid reserve index");
      if (membership[index] === membership[order[0]]) selected.push(index);
    }
    return selected;
  };
}
